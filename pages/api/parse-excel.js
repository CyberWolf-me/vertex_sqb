const fs = require("fs");
const os = require("os");
const path = require("path");
const { formidable } = require("formidable");
const { parseWorkbook } = require("../../lib/excel");
const { REPORT_TEMPLATES } = require("../../lib/templates");
const { addExcelVersion } = require("../../lib/data-store");

export const config = {
  api: {
    bodyParser: false,
  },
};

function asArray(value) {
  if (!value) return [];
  return Array.isArray(value) ? value : [value];
}

function readFirstField(fields, key) {
  const value = fields?.[key];
  if (Array.isArray(value)) return value[0] || "";
  return value || "";
}

function saveUpload(req) {
  const form = formidable({
    multiples: true,
    uploadDir: os.tmpdir(),
    keepExtensions: true,
    maxFileSize: 10 * 1024 * 1024,
  });

  return new Promise((resolve, reject) => {
    form.parse(req, (err, fields, files) => {
      if (err) return reject(err);
      const uploaded = asArray(files.file).filter(Boolean);
      if (!uploaded.length) return reject(new Error("No file uploaded."));
      resolve({ files: uploaded, fields });
    });
  });
}

function validateExcelFile(file) {
  const ext = path.extname(file.originalFilename || "").toLowerCase();
  const mime = String(file.mimetype || "").toLowerCase();
  const isExcelMime =
    mime.includes("spreadsheetml") ||
    mime.includes("excel") ||
    mime.includes("application/octet-stream");

  if (![".xlsx", ".xls"].includes(ext) && !isExcelMime) {
    throw new Error(`File ${file.originalFilename || ""} is not an Excel workbook.`);
  }
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const tempFiles = [];
  try {
    const { files, fields } = await saveUpload(req);
    const parsedFiles = [];
    const userId = String(readFirstField(fields, "userId") || "").trim();
    const userEmail = String(readFirstField(fields, "userEmail") || "").trim().toLowerCase();
    const organizationId = String(readFirstField(fields, "organizationId") || "").trim();
    const workspaceId = String(readFirstField(fields, "workspaceId") || "").trim();
    const sourceBranch = String(readFirstField(fields, "branch") || "main").trim() || "main";
    const commitMessageRaw = String(readFirstField(fields, "commitMessage") || "").trim();
    const shouldVersion = Boolean(userId);

    for (const file of files) {
      tempFiles.push(file.filepath);
      validateExcelFile(file);
      const parsed = parseWorkbook(file.filepath);
      if (!parsed.rows.length) {
        throw new Error(`Workbook ${file.originalFilename || ""} is empty or headers are missing.`);
      }

      const parsedFile = {
        fileName: file.originalFilename || "workbook.xlsx",
        sheetName: parsed.sheetName,
        preview: parsed.rows.slice(0, 8),
        columns: parsed.columns,
        headers: parsed.headers,
        rowCount: parsed.rows.length,
        templates: REPORT_TEMPLATES,
        allRows: parsed.rows,
      };

      if (shouldVersion) {
        try {
          parsedFile.version = addExcelVersion({
            userId,
            userEmail,
            organizationId,
            workspaceId,
            branch: sourceBranch,
            sourceFileName: parsedFile.fileName,
            sourceKey: parsedFile.fileName,
            sheetName: parsedFile.sheetName,
            commitMessage: commitMessageRaw || `Upload ${parsedFile.fileName}`,
            headers: parsed.headers,
            columns: parsed.columns,
            rows: parsed.rows,
            rowCount: parsed.rows.length,
            columnCount: parsed.headers.length,
          });
        } catch (versionError) {
          parsedFile.version = {
            created: false,
            error: versionError.message || "Failed to store snapshot.",
          };
        }
      }

      parsedFiles.push(parsedFile);
    }

    const first = parsedFiles[0] || null;
    return res.status(200).json({
      files: parsedFiles,
      ...(first || {}),
    });
  } catch (error) {
    const message = String(error?.message || "");
    const userFacing =
      message && !message.toLowerCase().includes("unexpected end")
        ? message
        : "Could not parse file. Please check workbook structure and try again.";

    return res.status(500).json({
      error: userFacing,
      details: message,
    });
  } finally {
    tempFiles.forEach((filepath) => {
      if (filepath && fs.existsSync(filepath)) {
        fs.unlinkSync(filepath);
      }
    });
  }
}
