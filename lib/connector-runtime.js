const XLSX = require("xlsx");
const { S3Client, GetObjectCommand } = require("@aws-sdk/client-s3");
const { BigQuery } = require("@google-cloud/bigquery");
const { google } = require("googleapis");
const snowflake = require("snowflake-sdk");
const { Client: PgClient } = require("pg");

function normalizeHeader(header) {
  return String(header || "")
    .trim()
    .toLowerCase()
    .replace(/[_-]+/g, " ");
}

function guessSemanticType(values) {
  const sample = values.filter((value) => value !== null && value !== undefined && value !== "").slice(0, 30);
  if (!sample.length) return "empty";

  let dateHits = 0;
  let numberHits = 0;
  let percentHits = 0;

  sample.forEach((value) => {
    const text = String(value).trim();
    if (!text) return;
    const asDate = new Date(text);
    if (!Number.isNaN(asDate.getTime()) && /[-/]/.test(text)) dateHits += 1;
    if (text.includes("%")) percentHits += 1;
    const numeric = Number(text.replace(/[$,%\s,]/g, ""));
    if (!Number.isNaN(numeric)) numberHits += 1;
  });

  if (dateHits / sample.length > 0.6) return "date";
  if (percentHits / sample.length > 0.5) return "percentage";
  if (numberHits / sample.length > 0.65) return "number";
  return "text";
}

function normalizeByType(value, type) {
  if (value === null || value === undefined || value === "") return null;
  if (type === "number" || type === "percentage") {
    const cast = Number(String(value).replace(/[$,%\s,]/g, ""));
    return Number.isFinite(cast) ? cast : String(value);
  }
  if (type === "date") {
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? String(value) : parsed.toISOString().slice(0, 10);
  }
  return String(value).trim();
}

function analyzeRows(rawRows) {
  const rows = Array.isArray(rawRows) ? rawRows : [];
  if (!rows.length) {
    throw new Error("No rows were provided by connector.");
  }

  const headers = Object.keys(rows[0]).filter(Boolean);
  const columns = headers.map((header) => {
    const semanticType = guessSemanticType(rows.map((row) => row[header]));
    return {
      name: header,
      normalized: normalizeHeader(header),
      semanticType,
    };
  });

  const normalizedRows = rows.map((row) => {
    const next = {};
    columns.forEach((column) => {
      next[column.name] = normalizeByType(row[column.name], column.semanticType);
    });
    return next;
  });

  return {
    headers,
    columns,
    rows: normalizedRows,
  };
}

function parseCsvText(csvText) {
  const workbook = XLSX.read(String(csvText || ""), { type: "string" });
  const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json(firstSheet, { defval: null });
  return analyzeRows(rows);
}

function parseRowsJson(rowsJson) {
  let parsed = rowsJson;
  if (typeof rowsJson === "string") {
    parsed = JSON.parse(rowsJson);
  }
  if (!Array.isArray(parsed)) {
    throw new Error("rowsJson must be an array.");
  }
  return analyzeRows(parsed);
}

async function loadConnectorDataset(connector) {
  const type = String(connector?.type || "").trim();
  const config = connector?.config || {};

  if (type === "drive-csv") {
    if (!config.csvText && !config.csvUrl) {
      throw new Error("Drive CSV connector requires csvText or csvUrl.");
    }
    const csvText = config.csvText || (await fetchText(config.csvUrl));
    return withSource(parseCsvText(csvText), connector.name);
  }

  if (type === "s3-csv") {
    const csvText = config.csvText || (await readS3Csv(config));
    return withSource(parseCsvText(csvText), connector.name);
  }

  if (type === "google-sheets") {
    const rows = await readGoogleSheetRows(config);
    return withSource(analyzeRows(rows), connector.name);
  }

  if (type === "sql") {
    if (!config.rowsJson) {
      throw new Error("SQL connector requires rowsJson in config.");
    }
    return withSource(parseRowsJson(config.rowsJson), connector.name);
  }

  if (type === "postgres") {
    const rows = await readPostgresRows(config);
    return withSource(analyzeRows(rows), connector.name);
  }

  if (type === "bigquery") {
    const rows = await readBigQueryRows(config);
    return withSource(analyzeRows(rows), connector.name);
  }

  if (type === "snowflake") {
    const rows = await readSnowflakeRows(config);
    return withSource(analyzeRows(rows), connector.name);
  }

  throw new Error(`Unsupported connector type: ${type}`);
}

async function testConnectorConnection(connector) {
  const dataset = await loadConnectorDataset(connector);
  return {
    ok: true,
    rowCount: dataset.rows.length,
    columnCount: dataset.headers.length,
  };
}

async function discoverConnectorSchema(connector) {
  const dataset = await loadConnectorDataset(connector);
  return {
    headers: dataset.headers,
    columns: dataset.columns,
    sampleRowCount: Math.min(dataset.rows.length, 8),
  };
}

module.exports = {
  analyzeRows,
  discoverConnectorSchema,
  loadConnectorDataset,
  parseCsvText,
  parseRowsJson,
  testConnectorConnection,
};

function withSource(parsed, sourceName) {
  return {
    ...parsed,
    sourceName,
  };
}

async function fetchText(url) {
  if (!url) throw new Error("Missing URL.");
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Failed to fetch source (${response.status}).`);
  }
  return response.text();
}

async function readS3Csv(config) {
  const bucket = String(config.bucket || "").trim();
  const key = String(config.key || "").trim();
  if (!bucket || !key) {
    throw new Error("S3 connector requires bucket and key.");
  }
  const client = new S3Client({
    region: config.region || process.env.AWS_REGION || "us-east-1",
    credentials:
      config.accessKeyId && config.secretAccessKey
        ? {
            accessKeyId: config.accessKeyId,
            secretAccessKey: config.secretAccessKey,
            sessionToken: config.sessionToken || undefined,
          }
        : undefined,
  });
  const response = await client.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
  if (!response?.Body) throw new Error("S3 object body is empty.");
  return streamToString(response.Body);
}

async function readGoogleSheetRows(config) {
  const spreadsheetId = String(config.spreadsheetId || "").trim();
  if (!spreadsheetId) throw new Error("Google Sheets requires spreadsheetId.");
  const range = String(config.range || config.sheetName || "Sheet1").trim();
  const auth = config.oauthAccessToken
    ? new google.auth.OAuth2()
    : config.apiKey
      ? null
      : null;
  if (auth && config.oauthAccessToken) {
    auth.setCredentials({ access_token: config.oauthAccessToken });
  }
  const sheets = google.sheets({
    version: "v4",
    auth: auth || undefined,
  });
  const request = {
    spreadsheetId,
    range,
  };
  if (config.apiKey) request.key = config.apiKey;
  const result = await sheets.spreadsheets.values.get(request);
  const values = Array.isArray(result?.data?.values) ? result.data.values : [];
  if (!values.length) throw new Error("Google Sheet returned no rows.");
  const [headers, ...body] = values;
  return body.map((row) => {
    const next = {};
    headers.forEach((header, index) => {
      next[String(header || `col_${index + 1}`)] = row[index] ?? null;
    });
    return next;
  });
}

async function readPostgresRows(config) {
  const query = String(config.query || "").trim();
  if (!query) throw new Error("Postgres connector requires query.");
  const client = new PgClient({
    connectionString: config.connectionString || undefined,
    host: config.host || undefined,
    port: config.port ? Number(config.port) : undefined,
    user: config.user || undefined,
    password: config.password || undefined,
    database: config.database || undefined,
    ssl: config.ssl ? { rejectUnauthorized: false } : undefined,
  });
  await client.connect();
  try {
    const result = await client.query(query);
    return result.rows || [];
  } finally {
    await client.end();
  }
}

async function readBigQueryRows(config) {
  const query = String(config.query || "").trim();
  if (!query) throw new Error("BigQuery connector requires query.");
  const credentials =
    typeof config.credentialsJson === "string" && config.credentialsJson.trim()
      ? JSON.parse(config.credentialsJson)
      : undefined;
  const client = new BigQuery({
    projectId: config.projectId || process.env.GOOGLE_CLOUD_PROJECT,
    credentials,
  });
  const [job] = await client.createQueryJob({ query });
  const [rows] = await job.getQueryResults();
  return rows || [];
}

async function readSnowflakeRows(config) {
  const query = String(config.query || "").trim();
  if (!query) throw new Error("Snowflake connector requires query.");
  const connection = snowflake.createConnection({
    account: config.account,
    username: config.username,
    password: config.password,
    warehouse: config.warehouse,
    database: config.database,
    schema: config.schema,
    role: config.role,
  });
  await new Promise((resolve, reject) => {
    connection.connect((err) => (err ? reject(err) : resolve()));
  });
  try {
    const rows = await new Promise((resolve, reject) => {
      connection.execute({
        sqlText: query,
        complete: (err, _stmt, data) => (err ? reject(err) : resolve(data || [])),
      });
    });
    return rows;
  } finally {
    connection.destroy(() => {});
  }
}

async function streamToString(stream) {
  const chunks = [];
  for await (const chunk of stream) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  return Buffer.concat(chunks).toString("utf8");
}
