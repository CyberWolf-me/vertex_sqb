const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const os = require("os");

const DATA_DIR = path.join(process.cwd(), "data");
const STORE_PATH = path.join(DATA_DIR, "app-store.json");
const ROLE_ORDER = { viewer: 1, editor: 2, admin: 3, owner: 4 };
const ENCRYPTION_SECRET = process.env.STORE_ENCRYPTION_KEY || `${os.hostname()}::${process.cwd()}::gridpilot`;
const ENCRYPTION_KEY = crypto.createHash("sha256").update(ENCRYPTION_SECRET).digest();
const SENSITIVE_CONFIG_KEYS = new Set([
  "password",
  "secretAccessKey",
  "sessionToken",
  "oauthAccessToken",
  "apiKey",
  "credentialsJson",
  "connectionString",
  "privateKey",
]);

const DEFAULT_STORE = {
  excelVersions: [],
  reports: [],
  shares: [],
  schedules: [],
  jobQueue: [],
  workerHeartbeat: null,
  connectors: [],
  deliveryChannels: [],
  recipientGroups: [],
  deliveryLogs: [],
  customTemplates: [],
  organizations: [],
  workspaces: [],
  memberships: [],
  enterprisePolicies: [],
  auditLogs: [],
  reportComments: [],
};

function ensureStoreFile() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(STORE_PATH)) {
    fs.writeFileSync(STORE_PATH, JSON.stringify(DEFAULT_STORE, null, 2), "utf8");
  }
}

function safeArray(value) {
  return Array.isArray(value) ? value : [];
}

function normalizeStore(parsed) {
  const connectors = safeArray(parsed?.connectors).map((connector) => ({
    ...connector,
    config: sanitizeConnectorConfigForStorage(connector?.config || {}),
  }));
  return {
    excelVersions: safeArray(parsed?.excelVersions),
    reports: safeArray(parsed?.reports),
    shares: safeArray(parsed?.shares),
    schedules: safeArray(parsed?.schedules),
    jobQueue: safeArray(parsed?.jobQueue),
    workerHeartbeat: parsed?.workerHeartbeat || null,
    connectors,
    deliveryChannels: safeArray(parsed?.deliveryChannels),
    recipientGroups: safeArray(parsed?.recipientGroups),
    deliveryLogs: safeArray(parsed?.deliveryLogs),
    customTemplates: safeArray(parsed?.customTemplates),
    organizations: safeArray(parsed?.organizations),
    workspaces: safeArray(parsed?.workspaces),
    memberships: safeArray(parsed?.memberships),
    enterprisePolicies: safeArray(parsed?.enterprisePolicies),
    auditLogs: safeArray(parsed?.auditLogs),
    reportComments: safeArray(parsed?.reportComments),
  };
}

function encryptValue(value) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", ENCRYPTION_KEY, iv);
  const encrypted = Buffer.concat([cipher.update(String(value), "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `enc::${iv.toString("base64")}::${authTag.toString("base64")}::${encrypted.toString("base64")}`;
}

function decryptValue(value) {
  if (typeof value !== "string" || !value.startsWith("enc::")) return value;
  const [, ivB64, tagB64, dataB64] = value.split("::");
  if (!ivB64 || !tagB64 || !dataB64) return value;
  const decipher = crypto.createDecipheriv(
    "aes-256-gcm",
    ENCRYPTION_KEY,
    Buffer.from(ivB64, "base64"),
  );
  decipher.setAuthTag(Buffer.from(tagB64, "base64"));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(dataB64, "base64")),
    decipher.final(),
  ]);
  return decrypted.toString("utf8");
}

function transformConfig(config, mode) {
  if (!config || typeof config !== "object" || Array.isArray(config)) return config;
  const next = {};
  Object.entries(config).forEach(([key, value]) => {
    if (value && typeof value === "object" && !Array.isArray(value)) {
      next[key] = transformConfig(value, mode);
      return;
    }
    const isSensitive = SENSITIVE_CONFIG_KEYS.has(key);
    if (mode === "encrypt" && isSensitive && value !== undefined && value !== null && value !== "") {
      if (typeof value === "string" && value.startsWith("enc::")) {
        next[key] = value;
        return;
      }
      next[key] = encryptValue(value);
      return;
    }
    if (mode === "decrypt" && isSensitive && typeof value === "string") {
      next[key] = decryptValue(value);
      return;
    }
    if (mode === "redact" && isSensitive && value) {
      next[key] = "***";
      return;
    }
    next[key] = value;
  });
  return next;
}

function sanitizeConnectorConfigForStorage(config) {
  return transformConfig(config || {}, "encrypt");
}

function hydrateConnectorConfig(config) {
  return transformConfig(config || {}, "decrypt");
}

function redactConnectorConfig(config) {
  return transformConfig(config || {}, "redact");
}

function readStore() {
  ensureStoreFile();
  try {
    const raw = fs.readFileSync(STORE_PATH, "utf8");
    return normalizeStore(JSON.parse(raw));
  } catch {
    return normalizeStore(DEFAULT_STORE);
  }
}

function writeStore(store) {
  ensureStoreFile();
  const normalized = normalizeStore(store);
  fs.writeFileSync(STORE_PATH, JSON.stringify(normalized, null, 2), "utf8");
}

function createId(prefix) {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

function sanitizeSlug(text) {
  return String(text || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
}

function normalizeSourceKey(text) {
  return (
    String(text || "")
      .trim()
      .toLowerCase()
      .replace(/\.[a-z0-9]+$/i, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 80) || "dataset"
  );
}

function normalizeBranchName(name) {
  const normalized = String(name || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9/_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
  return normalized || "main";
}

function hashRowByHeaders(row, headers) {
  const ordered = {};
  headers.forEach((header) => {
    ordered[header] = row?.[header] ?? null;
  });
  return JSON.stringify(ordered);
}

function computeSnapshotHash(headers, rows) {
  const hash = crypto.createHash("sha256");
  const headerList = safeArray(headers).map((header) => String(header || ""));
  hash.update(JSON.stringify(headerList));
  safeArray(rows).forEach((row) => {
    hash.update(hashRowByHeaders(row, headerList));
  });
  return hash.digest("hex").slice(0, 20);
}

function listVersionsForScope(store, input = {}) {
  const organizationId = String(input.organizationId || "").trim();
  const userId = String(input.userId || "").trim();
  const sourceKey = normalizeSourceKey(input.sourceKey || "");
  const branch = input.branch ? normalizeBranchName(input.branch) : "";

  return store.excelVersions.filter((version) => {
    if (sourceKey && version.sourceKey !== sourceKey) return false;
    if (branch && (version.branch || "main") !== branch) return false;
    if (organizationId) return (version.organizationId || "") === organizationId;
    return version.userId === userId;
  });
}

function findLatestVersion(store, input = {}) {
  const versions = listVersionsForScope(store, input).sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
  return versions[0] || null;
}

function roleAtLeast(role, requiredRole) {
  return (ROLE_ORDER[role] || 0) >= (ROLE_ORDER[requiredRole] || Number.MAX_SAFE_INTEGER);
}

function getUserRoleInOrg(store, { organizationId, userId, email }) {
  const normalizedEmail = String(email || "").trim().toLowerCase();
  const matches = store.memberships.filter(
    (membership) =>
      membership.organizationId === organizationId &&
      (membership.userId === userId || membership.email === normalizedEmail),
  );
  if (!matches.length) return "viewer";
  return matches.reduce((highest, current) => {
    return (ROLE_ORDER[current.role] || 0) > (ROLE_ORDER[highest] || 0) ? current.role : highest;
  }, "viewer");
}

function appendAuditLog(store, input) {
  const entry = {
    id: createId("audit"),
    organizationId: input.organizationId || "",
    userId: input.userId || "",
    email: String(input.email || "").trim().toLowerCase(),
    action: input.action || "unknown",
    entityType: input.entityType || "unknown",
    entityId: input.entityId || "",
    details: input.details || "",
    createdAt: new Date().toISOString(),
  };
  store.auditLogs.unshift(entry);
  if (store.auditLogs.length > 1500) {
    store.auditLogs = store.auditLogs.slice(0, 1500);
  }
  return entry;
}

function ensureEnterpriseContext(input) {
  const store = readStore();
  const userId = String(input?.userId || "").trim();
  const normalizedEmail = String(input?.email || "").trim().toLowerCase();
  const fullName = String(input?.fullName || "").trim();

  if (!userId || !normalizedEmail) {
    throw new Error("userId and email are required for enterprise context.");
  }

  const domain = normalizedEmail.includes("@")
    ? normalizedEmail.split("@")[1]
    : `${userId}.workspace`;
  const orgSlug = sanitizeSlug(domain) || sanitizeSlug(`org-${userId}`);

  let organization = store.organizations.find((item) => item.slug === orgSlug);
  if (!organization) {
    organization = {
      id: createId("org"),
      name: `${domain} Workspace`,
      slug: orgSlug,
      createdAt: new Date().toISOString(),
    };
    store.organizations.push(organization);
  }

  let workspace = store.workspaces.find((item) => item.organizationId === organization.id);
  if (!workspace) {
    workspace = {
      id: createId("wsp"),
      organizationId: organization.id,
      name: "Main Workspace",
      createdAt: new Date().toISOString(),
    };
    store.workspaces.push(workspace);
  }

  const existingMemberships = store.memberships.filter(
    (item) => item.organizationId === organization.id,
  );
  let membership = store.memberships.find(
    (item) =>
      item.organizationId === organization.id &&
      (item.userId === userId || item.email === normalizedEmail),
  );
  if (!membership) {
    membership = {
      id: createId("mbr"),
      organizationId: organization.id,
      userId,
      email: normalizedEmail,
      fullName,
      role: existingMemberships.length ? "viewer" : "owner",
      invitedBy: existingMemberships.length ? "" : "system",
      createdAt: new Date().toISOString(),
    };
    store.memberships.push(membership);
  } else {
    membership.userId = userId;
    membership.email = normalizedEmail;
    membership.fullName = fullName || membership.fullName || "";
  }

  let policy = store.enterprisePolicies.find((item) => item.organizationId === organization.id);
  if (!policy) {
    policy = {
      organizationId: organization.id,
      ssoRequired: false,
      mfaRequired: false,
      retentionDays: 90,
      updatedAt: new Date().toISOString(),
    };
    store.enterprisePolicies.push(policy);
  }

  writeStore(store);

  return {
    organization,
    workspace,
    membership,
    policy,
    role: membership.role,
  };
}

function listEnterpriseMembers(organizationId) {
  const store = readStore();
  return store.memberships
    .filter((item) => item.organizationId === organizationId)
    .map((member) => ({
      id: member.id,
      userId: member.userId,
      email: member.email,
      fullName: member.fullName || "",
      role: member.role,
      invitedBy: member.invitedBy || "",
      createdAt: member.createdAt,
    }));
}

function upsertEnterpriseMember(input) {
  const store = readStore();
  const organizationId = String(input.organizationId || "").trim();
  const normalizedEmail = String(input.email || "").trim().toLowerCase();
  const role = ["viewer", "editor", "admin", "owner"].includes(input.role)
    ? input.role
    : "viewer";
  if (!organizationId || !normalizedEmail) {
    throw new Error("organizationId and email are required.");
  }

  let membership = store.memberships.find(
    (item) => item.organizationId === organizationId && item.email === normalizedEmail,
  );
  if (!membership) {
    membership = {
      id: createId("mbr"),
      organizationId,
      userId: input.userId || "",
      email: normalizedEmail,
      fullName: input.fullName || "",
      role,
      invitedBy: input.invitedBy || "",
      createdAt: new Date().toISOString(),
    };
    store.memberships.push(membership);
  } else {
    membership.role = role;
    membership.userId = input.userId || membership.userId || "";
    membership.fullName = input.fullName || membership.fullName || "";
  }

  appendAuditLog(store, {
    organizationId,
    userId: input.actorUserId || "",
    email: input.actorEmail || "",
    action: "enterprise.member.upsert",
    entityType: "membership",
    entityId: membership.id,
    details: `${normalizedEmail} -> ${role}`,
  });

  writeStore(store);
  return membership;
}

function getEnterprisePolicy(organizationId) {
  const store = readStore();
  return (
    store.enterprisePolicies.find((item) => item.organizationId === organizationId) || {
      organizationId,
      ssoRequired: false,
      mfaRequired: false,
      retentionDays: 90,
      updatedAt: "",
    }
  );
}

function updateEnterprisePolicy(input) {
  const store = readStore();
  const organizationId = String(input.organizationId || "").trim();
  if (!organizationId) throw new Error("organizationId is required.");

  let policy = store.enterprisePolicies.find((item) => item.organizationId === organizationId);
  if (!policy) {
    policy = {
      organizationId,
      ssoRequired: false,
      mfaRequired: false,
      retentionDays: 90,
      updatedAt: new Date().toISOString(),
    };
    store.enterprisePolicies.push(policy);
  }

  if (typeof input.ssoRequired === "boolean") policy.ssoRequired = input.ssoRequired;
  if (typeof input.mfaRequired === "boolean") policy.mfaRequired = input.mfaRequired;
  if (Number.isFinite(Number(input.retentionDays))) {
    const nextDays = Math.max(7, Math.min(3650, Number(input.retentionDays)));
    policy.retentionDays = nextDays;
  }
  policy.updatedAt = new Date().toISOString();

  appendAuditLog(store, {
    organizationId,
    userId: input.actorUserId || "",
    email: input.actorEmail || "",
    action: "enterprise.policy.update",
    entityType: "policy",
    entityId: organizationId,
    details: JSON.stringify({
      ssoRequired: policy.ssoRequired,
      mfaRequired: policy.mfaRequired,
      retentionDays: policy.retentionDays,
    }),
  });

  writeStore(store);
  return policy;
}

function listAuditLogs(input) {
  const store = readStore();
  const organizationId = String(input?.organizationId || "").trim();
  const limit = Math.max(1, Math.min(500, Number(input?.limit || 100)));
  return store.auditLogs
    .filter((entry) => !organizationId || entry.organizationId === organizationId)
    .slice(0, limit);
}

function extractMentions(text) {
  const content = String(text || "");
  const matches = content.match(/@[a-zA-Z0-9._-]+/g) || [];
  return Array.from(new Set(matches.map((entry) => entry.slice(1).toLowerCase())));
}

function addReportComment(input) {
  const store = readStore();
  const report = store.reports.find((item) => item.id === input.reportId);
  if (!report) throw new Error("Report not found.");

  const createdAt = new Date().toISOString();
  const mentions = extractMentions(input.content);
  const slaHours = Math.max(1, Number(input.slaHours || 24));
  const dueAt = new Date(Date.now() + slaHours * 60 * 60 * 1000).toISOString();
  const comment = {
    id: createId("cmt"),
    reportId: input.reportId,
    organizationId: report.organizationId || "",
    authorUserId: input.authorUserId || "",
    authorEmail: String(input.authorEmail || "").trim().toLowerCase(),
    anchorKey: String(input.anchorKey || "overview").trim() || "overview",
    content: String(input.content || "").trim(),
    mentions,
    status: "open",
    dueAt,
    createdAt,
    updatedAt: createdAt,
    resolvedAt: "",
  };
  store.reportComments.unshift(comment);

  appendAuditLog(store, {
    organizationId: report.organizationId || "",
    userId: input.authorUserId || "",
    email: input.authorEmail || "",
    action: "report.comment.created",
    entityType: "reportComment",
    entityId: comment.id,
    details: `${comment.anchorKey} mentions:${mentions.join(",")}`,
  });

  writeStore(store);
  return comment;
}

function listReportComments(input = {}) {
  const store = readStore();
  const reportId = String(input.reportId || "").trim();
  const organizationId = String(input.organizationId || "").trim();
  return store.reportComments
    .filter((comment) => {
      if (reportId && comment.reportId !== reportId) return false;
      if (organizationId && comment.organizationId !== organizationId) return false;
      return true;
    })
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

function updateReportComment(input) {
  const store = readStore();
  const comment = store.reportComments.find((entry) => entry.id === input.commentId);
  if (!comment) throw new Error("Comment not found.");
  const report = store.reports.find((entry) => entry.id === comment.reportId);
  if (!report) throw new Error("Report not found for comment.");
  const actorUserId = String(input.actorUserId || "").trim();
  const actorEmail = String(input.actorEmail || "").trim().toLowerCase();
  if (!actorUserId && !actorEmail) throw new Error("actor identity is required.");

  const actorRole = report.organizationId
    ? getUserRoleInOrg(store, {
        organizationId: report.organizationId,
        userId: actorUserId,
        email: actorEmail,
      })
    : "viewer";
  const canModerate =
    comment.authorUserId === actorUserId ||
    (comment.authorEmail && comment.authorEmail === actorEmail) ||
    report.userId === actorUserId ||
    roleAtLeast(actorRole, "admin");
  if (!canModerate) {
    throw new Error("Forbidden.");
  }

  if (typeof input.status === "string" && ["open", "resolved"].includes(input.status)) {
    comment.status = input.status;
    comment.resolvedAt = input.status === "resolved" ? new Date().toISOString() : "";
  }
  if (typeof input.content === "string" && input.content.trim()) {
    comment.content = input.content.trim();
    comment.mentions = extractMentions(comment.content);
  }
  comment.updatedAt = new Date().toISOString();
  writeStore(store);
  return comment;
}

function listCommentSlaReminders(input = {}) {
  const nowMs = Date.now();
  return listReportComments({
    organizationId: input.organizationId || "",
  }).filter((comment) => comment.status === "open" && new Date(comment.dueAt || 0).getTime() <= nowMs);
}

function applyRetentionPolicy(store, organizationId) {
  const policy = store.enterprisePolicies.find((item) => item.organizationId === organizationId);
  const retentionDays = Number(policy?.retentionDays || 90);
  const cutoffMs = Date.now() - retentionDays * 24 * 60 * 60 * 1000;
  store.reports = store.reports.filter((report) => {
    if (report.organizationId !== organizationId) return true;
    const createdMs = new Date(report.createdAt || 0).getTime();
    return createdMs >= cutoffMs;
  });
}

function buildReportRecord(input) {
  const createdAt = input.createdAt || new Date().toISOString();
  const autoPublish = Boolean(input.autoPublish);
  const status = autoPublish ? "published" : input.status || "draft";
  const initialEvent = {
    id: createId("wf"),
    action: autoPublish ? "auto_published" : "created",
    actorUserId: input.actorUserId || input.userId || "",
    actorEmail: input.actorEmail || input.userEmail || "",
    comment: input.workflowComment || "",
    createdAt,
  };

  return {
    id: createId("rpt"),
    userId: input.userId,
    userEmail: input.userEmail || "",
    organizationId: input.organizationId || "",
    workspaceId: input.workspaceId || "",
    title: input.title || "Automated Report",
    templateId: input.templateId || "overview",
    templateName: input.templateName || "General Business Overview",
    summaryStyle: input.summaryStyle || "balanced",
    sourceFileName: input.sourceFileName || "",
    rowCount: Number(input.rowCount || 0),
    filteredRowCount: Number(input.filteredRowCount || 0),
    insightCount: Number(input.insightCount || 0),
    insights: safeArray(input.insights),
    insightEngine: input.insightEngine || "rules",
    aiError: input.aiError || "",
    branding: input.branding || null,
    filters: input.filters || null,
    filterStats: input.filterStats || null,
    qualityReport: input.qualityReport || null,
    scheduleId: input.scheduleId || "",
    filename: input.filename || `${input.templateId || "report"}.pdf`,
    pdfBase64: input.pdfBase64 || "",
    status,
    reviewers: safeArray(input.reviewers).map((entry) => String(entry).trim().toLowerCase()),
    reviewDecisions: safeArray(input.reviewDecisions),
    workflowEvents: safeArray(input.workflowEvents).length
      ? safeArray(input.workflowEvents)
      : [initialEvent],
    createdAt,
    submittedAt: input.submittedAt || "",
    publishedAt: autoPublish ? createdAt : input.publishedAt || "",
  };
}

function asReportMeta(report, includePdf = false) {
  const base = {
    id: report.id,
    userId: report.userId,
    userEmail: report.userEmail,
    organizationId: report.organizationId || "",
    workspaceId: report.workspaceId || "",
    title: report.title,
    templateId: report.templateId,
    templateName: report.templateName,
    summaryStyle: report.summaryStyle,
    sourceFileName: report.sourceFileName,
    rowCount: report.rowCount,
    filteredRowCount: report.filteredRowCount,
    insightCount: report.insightCount,
    insights: safeArray(report.insights),
    insightEngine: report.insightEngine,
    aiError: report.aiError,
    branding: report.branding || null,
    filters: report.filters || null,
    filterStats: report.filterStats || null,
    qualityReport: report.qualityReport || null,
    scheduleId: report.scheduleId || "",
    status: report.status || "draft",
    reviewers: safeArray(report.reviewers),
    reviewDecisions: safeArray(report.reviewDecisions),
    workflowEvents: safeArray(report.workflowEvents),
    publishedAt: report.publishedAt || "",
    createdAt: report.createdAt,
  };
  if (includePdf) {
    return {
      ...base,
      pdfBase64: report.pdfBase64 || "",
      filename: report.filename || `${report.templateId || "report"}.pdf`,
    };
  }
  return base;
}

function asExcelVersionMeta(version, includeSnapshot = false) {
  const base = {
    id: version.id,
    userId: version.userId,
    userEmail: version.userEmail || "",
    organizationId: version.organizationId || "",
    workspaceId: version.workspaceId || "",
    sourceFileName: version.sourceFileName || "Workbook",
    sourceKey: version.sourceKey || "dataset",
    sheetName: version.sheetName || "",
    branch: version.branch || "main",
    versionNumber: Number(version.versionNumber || 1),
    parentVersionId: version.parentVersionId || "",
    branchRootFromVersionId: version.branchRootFromVersionId || "",
    mergeSourceVersionId: version.mergeSourceVersionId || "",
    mergeSourceBranch: version.mergeSourceBranch || "",
    commitMessage: version.commitMessage || "",
    rowCount: Number(version.rowCount || 0),
    columnCount: Number(version.columnCount || 0),
    snapshotHash: version.snapshotHash || "",
    createdAt: version.createdAt,
  };

  if (!includeSnapshot) return base;

  return {
    ...base,
    headers: safeArray(version.headers),
    columns: safeArray(version.columns),
    rows: safeArray(version.rows),
    preview: safeArray(version.rows).slice(0, 8),
  };
}

function addExcelVersion(input) {
  const store = readStore();
  const userId = String(input.userId || "").trim();
  if (!userId) throw new Error("userId is required.");

  const organizationId = String(input.organizationId || "").trim();
  const workspaceId = String(input.workspaceId || "").trim();
  const branch = normalizeBranchName(input.branch || "main");
  const sourceFileName = String(input.sourceFileName || "Workbook").trim() || "Workbook";
  const sourceKey = normalizeSourceKey(input.sourceKey || sourceFileName || input.sheetName || "dataset");
  const headers = safeArray(input.headers);
  const rows = safeArray(input.rows);
  const columns = safeArray(input.columns);
  const rowCount = Number(input.rowCount || rows.length || 0);
  const columnCount = Number(input.columnCount || headers.length || columns.length || 0);
  const snapshotHash = computeSnapshotHash(headers, rows);

  const existingVersions = listVersionsForScope(store, {
    sourceKey,
    branch,
    organizationId,
    userId,
  })
    .sort((a, b) => Number(b.versionNumber || 0) - Number(a.versionNumber || 0));

  const latest = existingVersions[0] || null;
  if (!input.forceCreate && latest && latest.snapshotHash === snapshotHash) {
    return {
      ...asExcelVersionMeta(latest, false),
      created: false,
      duplicateOf: latest.id,
    };
  }

  const createdAt = input.createdAt || new Date().toISOString();
  const version = {
    id: createId("xlsv"),
    userId,
    userEmail: String(input.userEmail || "").trim().toLowerCase(),
    organizationId,
    workspaceId,
    sourceFileName,
    sourceKey,
    sheetName: String(input.sheetName || "").trim(),
    branch,
    versionNumber: (latest ? Number(latest.versionNumber || 0) : 0) + 1,
    parentVersionId: input.parentVersionId || latest?.id || "",
    branchRootFromVersionId: input.branchRootFromVersionId || "",
    mergeSourceVersionId: input.mergeSourceVersionId || "",
    mergeSourceBranch: input.mergeSourceBranch || "",
    commitMessage:
      String(input.commitMessage || "").trim() ||
      `Snapshot import (${sourceFileName})`,
    rowCount,
    columnCount,
    snapshotHash,
    headers,
    columns,
    rows,
    createdAt,
  };

  store.excelVersions.unshift(version);
  if (store.excelVersions.length > 1500) {
    store.excelVersions = store.excelVersions.slice(0, 1500);
  }

  appendAuditLog(store, {
    organizationId,
    userId,
    email: version.userEmail,
    action: "excel.version.created",
    entityType: "excelVersion",
    entityId: version.id,
    details: `${sourceFileName}#${version.versionNumber} (${version.snapshotHash})`,
  });

  writeStore(store);
  return {
    ...asExcelVersionMeta(version, false),
    created: true,
    duplicateOf: "",
  };
}

function listExcelVersionsByUser(userId, options = {}) {
  const store = readStore();
  const organizationId = String(options.organizationId || "").trim();
  const sourceKey = normalizeSourceKey(options.sourceKey || "");
  const branch = options.branch ? normalizeBranchName(options.branch) : "";
  const limit = Math.max(1, Math.min(400, Number(options.limit || 120)));

  return store.excelVersions
    .filter((version) => {
      if (organizationId) {
        if ((version.organizationId || "") !== organizationId) return false;
      } else if (version.userId !== userId) {
        return false;
      }

      if (options.sourceKey && version.sourceKey !== sourceKey) return false;
      if (branch && (version.branch || "main") !== branch) return false;
      return true;
    })
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, limit)
    .map((version) => asExcelVersionMeta(version, false));
}

function getExcelVersionById(versionId) {
  const store = readStore();
  return store.excelVersions.find((version) => version.id === versionId) || null;
}

function listExcelBranches(input = {}) {
  const store = readStore();
  const userId = String(input.userId || "").trim();
  const organizationId = String(input.organizationId || "").trim();
  const sourceKey = normalizeSourceKey(input.sourceKey || "");
  const scoped = listVersionsForScope(store, { userId, organizationId, sourceKey });

  const grouped = new Map();
  scoped.forEach((version) => {
    const branch = normalizeBranchName(version.branch || "main");
    const current = grouped.get(branch);
    if (!current) {
      grouped.set(branch, {
        branch,
        commitCount: 1,
        head: version,
      });
      return;
    }
    current.commitCount += 1;
    const currentHeadTime = new Date(current.head.createdAt || 0).getTime();
    const nextHeadTime = new Date(version.createdAt || 0).getTime();
    if (nextHeadTime > currentHeadTime) {
      current.head = version;
    }
  });

  return [...grouped.values()]
    .sort((a, b) => a.branch.localeCompare(b.branch))
    .map((entry) => ({
      branch: entry.branch,
      commitCount: entry.commitCount,
      head: asExcelVersionMeta(entry.head, false),
    }));
}

function createExcelBranch(input = {}) {
  const store = readStore();
  const userId = String(input.userId || "").trim();
  if (!userId) throw new Error("userId is required.");

  const organizationId = String(input.organizationId || "").trim();
  const sourceKey = normalizeSourceKey(input.sourceKey || "");
  if (!sourceKey) throw new Error("sourceKey is required.");

  const fromBranch = normalizeBranchName(input.fromBranch || "main");
  const newBranch = normalizeBranchName(input.newBranch || "");
  if (!newBranch) throw new Error("newBranch is required.");

  const existingBranchHead = findLatestVersion(store, {
    userId,
    organizationId,
    sourceKey,
    branch: newBranch,
  });
  if (existingBranchHead) throw new Error("Branch already exists.");

  const sourceHead = findLatestVersion(store, {
    userId,
    organizationId,
    sourceKey,
    branch: fromBranch,
  });
  if (!sourceHead) throw new Error("Source branch has no commits.");

  const created = addExcelVersion({
    userId,
    userEmail: input.userEmail || sourceHead.userEmail || "",
    organizationId,
    workspaceId: input.workspaceId || sourceHead.workspaceId || "",
    sourceFileName: sourceHead.sourceFileName,
    sourceKey,
    sheetName: sourceHead.sheetName,
    branch: newBranch,
    commitMessage:
      String(input.commitMessage || "").trim() ||
      `Branch '${newBranch}' created from '${fromBranch}'`,
    headers: safeArray(sourceHead.headers),
    columns: safeArray(sourceHead.columns),
    rows: safeArray(sourceHead.rows),
    rowCount: Number(sourceHead.rowCount || 0),
    columnCount: Number(sourceHead.columnCount || 0),
    forceCreate: true,
    parentVersionId: sourceHead.id,
    branchRootFromVersionId: sourceHead.id,
  });

  return {
    branch: newBranch,
    fromBranch,
    head: created,
  };
}

function switchExcelBranch(input = {}) {
  const store = readStore();
  const userId = String(input.userId || "").trim();
  if (!userId) throw new Error("userId is required.");

  const organizationId = String(input.organizationId || "").trim();
  const sourceKey = normalizeSourceKey(input.sourceKey || "");
  if (!sourceKey) throw new Error("sourceKey is required.");

  const branch = normalizeBranchName(input.branch || "main");
  const head = findLatestVersion(store, {
    userId,
    organizationId,
    sourceKey,
    branch,
  });

  if (!head) {
    throw new Error(`Branch '${branch}' has no commits.`);
  }

  appendAuditLog(store, {
    organizationId,
    userId,
    email: input.userEmail || "",
    action: "excel.branch.switch",
    entityType: "excelBranch",
    entityId: branch,
    details: `${sourceKey}@${branch} -> ${head.id}`,
  });
  writeStore(store);

  return {
    branch,
    sourceKey,
    head: asExcelVersionMeta(head, true),
  };
}

function mergeExcelBranches(input = {}) {
  const store = readStore();
  const userId = String(input.userId || "").trim();
  if (!userId) throw new Error("userId is required.");

  const organizationId = String(input.organizationId || "").trim();
  const workspaceId = String(input.workspaceId || "").trim();
  const sourceKey = normalizeSourceKey(input.sourceKey || "");
  if (!sourceKey) throw new Error("sourceKey is required.");

  const sourceBranch = normalizeBranchName(input.sourceBranch || "");
  const targetBranch = normalizeBranchName(input.targetBranch || "");
  if (!sourceBranch || !targetBranch) {
    throw new Error("sourceBranch and targetBranch are required.");
  }
  if (sourceBranch === targetBranch) {
    throw new Error("Cannot merge the same branch into itself.");
  }

  const sourceHead = findLatestVersion(store, {
    userId,
    organizationId,
    sourceKey,
    branch: sourceBranch,
  });
  const targetHead = findLatestVersion(store, {
    userId,
    organizationId,
    sourceKey,
    branch: targetBranch,
  });

  if (!sourceHead) throw new Error("Source branch has no commits.");
  if (!targetHead) throw new Error("Target branch has no commits.");

  if (sourceHead.snapshotHash === targetHead.snapshotHash) {
    return {
      merged: false,
      reason: "up_to_date",
      sourceBranch,
      targetBranch,
      sourceHead: asExcelVersionMeta(sourceHead, false),
      targetHead: asExcelVersionMeta(targetHead, false),
      mergeCommit: null,
    };
  }

  const mergeCommit = addExcelVersion({
    userId,
    userEmail: input.userEmail || targetHead.userEmail || "",
    organizationId,
    workspaceId: workspaceId || targetHead.workspaceId || "",
    sourceFileName: targetHead.sourceFileName || sourceHead.sourceFileName,
    sourceKey,
    sheetName: targetHead.sheetName || sourceHead.sheetName,
    branch: targetBranch,
    commitMessage:
      String(input.commitMessage || "").trim() ||
      `Merge '${sourceBranch}' into '${targetBranch}'`,
    headers: safeArray(sourceHead.headers),
    columns: safeArray(sourceHead.columns),
    rows: safeArray(sourceHead.rows),
    rowCount: Number(sourceHead.rowCount || 0),
    columnCount: Number(sourceHead.columnCount || 0),
    forceCreate: true,
    parentVersionId: targetHead.id,
    mergeSourceVersionId: sourceHead.id,
    mergeSourceBranch: sourceBranch,
  });

  return {
    merged: true,
    reason: "",
    sourceBranch,
    targetBranch,
    sourceHead: asExcelVersionMeta(sourceHead, false),
    targetHead: asExcelVersionMeta(targetHead, false),
    mergeCommit,
  };
}

function addReport(input) {
  const store = readStore();
  const report = buildReportRecord(input);
  store.reports.unshift(report);

  if (report.organizationId) {
    applyRetentionPolicy(store, report.organizationId);
  }

  if (store.reports.length > 1200) {
    store.reports = store.reports.slice(0, 1200);
  }

  appendAuditLog(store, {
    organizationId: report.organizationId,
    userId: report.userId,
    email: report.userEmail,
    action: "report.created",
    entityType: "report",
    entityId: report.id,
    details: `${report.title} (${report.status})`,
  });

  writeStore(store);
  return asReportMeta(report, false);
}

function listReportsByUser(userId, options = {}) {
  const store = readStore();
  const organizationId = options.organizationId || "";
  return store.reports
    .filter((report) => {
      if (organizationId) return report.organizationId === organizationId;
      return report.userId === userId;
    })
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .map((report) => asReportMeta(report, false));
}

function getReportById(reportId) {
  const store = readStore();
  return store.reports.find((report) => report.id === reportId) || null;
}

function updateReportWorkflow(input) {
  const store = readStore();
  const report = store.reports.find((item) => item.id === input.reportId);
  if (!report) throw new Error("Report not found.");

  const action = String(input.action || "").trim();
  const actorEmail = String(input.actorEmail || "").trim().toLowerCase();
  const actorUserId = String(input.actorUserId || "").trim();
  const comment = String(input.comment || "").trim();
  const reviewers = safeArray(input.reviewers).map((entry) => String(entry).trim().toLowerCase());

  const event = {
    id: createId("wf"),
    action,
    actorUserId,
    actorEmail,
    comment,
    createdAt: new Date().toISOString(),
  };

  if (action === "submit_for_review") {
    report.status = "review_pending";
    report.reviewers = reviewers.length ? reviewers : report.reviewers || [];
    report.reviewDecisions = [];
    report.submittedAt = new Date().toISOString();
  } else if (action === "approve") {
    const reviewerSet = new Set(safeArray(report.reviewers));
    if (reviewerSet.size && !reviewerSet.has(actorEmail)) {
      throw new Error("Only assigned reviewers can approve.");
    }
    const decisions = safeArray(report.reviewDecisions).filter(
      (entry) => entry.email !== actorEmail,
    );
    decisions.push({
      email: actorEmail,
      decision: "approved",
      createdAt: new Date().toISOString(),
      comment,
    });
    report.reviewDecisions = decisions;
    const approved = safeArray(report.reviewers).every((email) =>
      decisions.some((entry) => entry.email === email && entry.decision === "approved"),
    );
    report.status = approved || !safeArray(report.reviewers).length ? "approved" : "review_pending";
  } else if (action === "reject") {
    report.status = "changes_requested";
    const decisions = safeArray(report.reviewDecisions).filter(
      (entry) => entry.email !== actorEmail,
    );
    decisions.push({
      email: actorEmail,
      decision: "rejected",
      createdAt: new Date().toISOString(),
      comment,
    });
    report.reviewDecisions = decisions;
  } else if (action === "publish") {
    if (!["approved", "draft"].includes(report.status)) {
      throw new Error("Only approved or draft reports can be published.");
    }
    report.status = "published";
    report.publishedAt = new Date().toISOString();
  } else if (action === "add_comment") {
    // Comment only, no state transition.
  } else {
    throw new Error("Unsupported workflow action.");
  }

  report.workflowEvents = [...safeArray(report.workflowEvents), event];

  appendAuditLog(store, {
    organizationId: report.organizationId || "",
    userId: actorUserId,
    email: actorEmail,
    action: `report.workflow.${action}`,
    entityType: "report",
    entityId: report.id,
    details: comment,
  });

  writeStore(store);
  return asReportMeta(report, false);
}

function createShare(input) {
  const store = readStore();
  const report = store.reports.find((item) => item.id === input.reportId);
  if (!report) {
    throw new Error("Report not found.");
  }
  if (report.userId !== input.ownerUserId) {
    throw new Error("Only the report owner can create share links.");
  }
  if (report.status !== "published") {
    throw new Error("Only published reports can be shared.");
  }

  const token = createId("share");
  const members = safeArray(input.members)
    .map((member) => ({
      email: String(member.email || "").trim().toLowerCase(),
      role: ["viewer", "editor"].includes(member.role) ? member.role : "viewer",
    }))
    .filter((member) => member.email);

  const share = {
    id: createId("shr"),
    token,
    reportId: input.reportId,
    ownerUserId: input.ownerUserId,
    ownerEmail: String(input.ownerEmail || "").trim().toLowerCase(),
    allowAnyone: Boolean(input.allowAnyone),
    members,
    createdAt: new Date().toISOString(),
    expiresAt: new Date(
      Date.now() + Math.max(1, Number(input.expiresInDays || 30)) * 24 * 60 * 60 * 1000,
    ).toISOString(),
    revokedAt: "",
  };

  store.shares.unshift(share);

  appendAuditLog(store, {
    organizationId: report.organizationId || "",
    userId: input.ownerUserId || "",
    email: input.ownerEmail || "",
    action: "share.created",
    entityType: "share",
    entityId: share.id,
    details: `report:${report.id}`,
  });

  writeStore(store);
  return share;
}

function listSharesForPrincipal({ userId, email, organizationId = "" }) {
  const store = readStore();
  const normalizedEmail = String(email || "").trim().toLowerCase();

  return store.shares
    .filter((share) => {
      if (share.revokedAt) return false;
      if (new Date(share.expiresAt || 0).getTime() <= Date.now()) return false;
      if (share.ownerUserId === userId) return true;
      return safeArray(share.members).some((member) => member.email === normalizedEmail);
    })
    .map((share) => {
      const report = store.reports.find((item) => item.id === share.reportId);
      if (!report) return null;
      if (organizationId && report.organizationId !== organizationId) return null;
      return {
        id: share.id,
        token: share.token,
        reportId: share.reportId,
        reportTitle: report.title || "Report",
        sourceFileName: report.sourceFileName || "",
        allowAnyone: Boolean(share.allowAnyone),
        createdAt: share.createdAt,
        expiresAt: share.expiresAt || "",
        revokedAt: share.revokedAt || "",
        ownerUserId: share.ownerUserId,
      };
    })
    .filter(Boolean)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

function getShareWithReport(token) {
  const store = readStore();
  const share = store.shares.find((item) => item.token === token);
  if (!share) return null;
  if (share.revokedAt) return null;
  if (new Date(share.expiresAt || 0).getTime() <= Date.now()) return null;
  const report = store.reports.find((item) => item.id === share.reportId);
  if (!report) return null;
  return { share, report };
}

function revokeShare(input = {}) {
  const store = readStore();
  const share = store.shares.find((entry) => entry.id === input.shareId);
  if (!share) throw new Error("Share not found.");
  if (share.ownerUserId !== input.ownerUserId) throw new Error("Only owner can revoke share.");
  share.revokedAt = new Date().toISOString();
  writeStore(store);
  return share;
}

function resolveShareRole(share, principal) {
  const email = String(principal?.email || "").trim().toLowerCase();
  const userId = String(principal?.userId || "");
  if (share.ownerUserId === userId) return "owner";
  const member = safeArray(share.members).find((item) => item.email === email);
  if (member) return member.role;
  if (share.allowAnyone) return "viewer";
  return "none";
}

function computeNextRunIso(frequency, fromIso) {
  const base = fromIso ? new Date(fromIso) : new Date();
  const current = base.getTime();
  const delta = frequency === "weekly" ? 7 * 24 * 60 * 60 * 1000 : 24 * 60 * 60 * 1000;
  return new Date(current + delta).toISOString();
}

function createSchedule(input) {
  const store = readStore();
  const nowIso = new Date().toISOString();
  const frequency = input.frequency === "weekly" ? "weekly" : "daily";
  const nextRunAt = input.startImmediately ? nowIso : computeNextRunIso(frequency, nowIso);

  const schedule = {
    id: createId("sch"),
    userId: input.userId,
    userEmail: String(input.userEmail || "").trim().toLowerCase(),
    organizationId: input.organizationId || "",
    workspaceId: input.workspaceId || "",
    name: input.name || `Scheduled ${frequency} report`,
    frequency,
    sourceFileName: input.sourceFileName || "",
    active: true,
    nextRunAt,
    lastRunAt: "",
    lastError: "",
    payload: input.payload || {},
    deliveryConfig: input.deliveryConfig || { channelIds: [], recipientGroupIds: [], recipients: [] },
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  store.schedules.unshift(schedule);

  appendAuditLog(store, {
    organizationId: schedule.organizationId || "",
    userId: schedule.userId,
    email: schedule.userEmail,
    action: "schedule.created",
    entityType: "schedule",
    entityId: schedule.id,
    details: `${schedule.name} (${schedule.frequency})`,
  });

  writeStore(store);
  return {
    id: schedule.id,
    name: schedule.name,
    frequency: schedule.frequency,
    active: schedule.active,
    sourceFileName: schedule.sourceFileName,
    nextRunAt: schedule.nextRunAt,
    lastRunAt: schedule.lastRunAt,
    lastError: schedule.lastError,
    deliveryConfig: schedule.deliveryConfig,
    createdAt: schedule.createdAt,
  };
}

function listSchedulesByUser(userId, options = {}) {
  const store = readStore();
  const organizationId = options.organizationId || "";
  return store.schedules
    .filter((schedule) => {
      if (organizationId) return schedule.organizationId === organizationId;
      return schedule.userId === userId;
    })
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .map((schedule) => ({
      id: schedule.id,
      name: schedule.name,
      frequency: schedule.frequency,
      active: schedule.active,
      sourceFileName: schedule.sourceFileName || "",
      nextRunAt: schedule.nextRunAt,
      lastRunAt: schedule.lastRunAt || "",
      lastError: schedule.lastError || "",
      deliveryConfig: schedule.deliveryConfig || { channelIds: [], recipientGroupIds: [], recipients: [] },
      createdAt: schedule.createdAt,
    }));
}

function updateSchedule(input) {
  const store = readStore();
  const index = store.schedules.findIndex(
    (schedule) => schedule.id === input.id && schedule.userId === input.userId,
  );
  if (index === -1) {
    throw new Error("Schedule not found.");
  }

  const current = store.schedules[index];
  const frequency = input.frequency === "weekly" ? "weekly" : input.frequency === "daily" ? "daily" : current.frequency;
  const active = typeof input.active === "boolean" ? input.active : current.active;

  const updated = {
    ...current,
    name: input.name || current.name,
    frequency,
    active,
    deliveryConfig: input.deliveryConfig || current.deliveryConfig,
    updatedAt: new Date().toISOString(),
  };

  if (updated.active && new Date(updated.nextRunAt).getTime() < Date.now()) {
    updated.nextRunAt = computeNextRunIso(updated.frequency, new Date().toISOString());
  }

  store.schedules[index] = updated;

  appendAuditLog(store, {
    organizationId: updated.organizationId || "",
    userId: input.userId || "",
    email: input.userEmail || "",
    action: "schedule.updated",
    entityType: "schedule",
    entityId: updated.id,
    details: JSON.stringify({
      name: updated.name,
      frequency: updated.frequency,
      active: updated.active,
    }),
  });

  writeStore(store);

  return {
    id: updated.id,
    name: updated.name,
    frequency: updated.frequency,
    active: updated.active,
    sourceFileName: updated.sourceFileName || "",
    nextRunAt: updated.nextRunAt,
    lastRunAt: updated.lastRunAt || "",
    lastError: updated.lastError || "",
    deliveryConfig: updated.deliveryConfig || { channelIds: [], recipientGroupIds: [], recipients: [] },
    createdAt: updated.createdAt,
  };
}

function listDueSchedules(input = {}) {
  const store = readStore();
  const nowMs = new Date(input.nowIso || new Date().toISOString()).getTime();
  const userId = input.userId || "";
  const organizationId = input.organizationId || "";
  return store.schedules.filter((schedule) => {
    if (!schedule.active) return false;
    if (userId && schedule.userId !== userId) return false;
    if (organizationId && schedule.organizationId !== organizationId) return false;
    const dueAt = new Date(schedule.nextRunAt).getTime();
    return Number.isFinite(dueAt) && dueAt <= nowMs;
  });
}

function enqueueDueScheduleJobs(input = {}) {
  const store = readStore();
  const dueSchedules = listDueSchedules({
    userId: input.userId || "",
    organizationId: input.organizationId || "",
    nowIso: input.nowIso || new Date().toISOString(),
  });
  let queued = 0;

  dueSchedules.forEach((schedule) => {
    const existing = store.jobQueue.find(
      (job) =>
        job.scheduleId === schedule.id &&
        ["queued", "running"].includes(job.status),
    );
    if (existing) return;
    store.jobQueue.push({
      id: createId("job"),
      scheduleId: schedule.id,
      userId: schedule.userId,
      organizationId: schedule.organizationId || "",
      status: "queued",
      attempts: 0,
      lastError: "",
      queuedAt: new Date().toISOString(),
      startedAt: "",
      finishedAt: "",
    });
    queued += 1;
  });

  if (queued > 0) writeStore(store);
  return queued;
}

function claimNextJob(workerId) {
  const store = readStore();
  const job = store.jobQueue.find((entry) => entry.status === "queued");
  if (!job) return null;
  job.status = "running";
  job.startedAt = new Date().toISOString();
  job.workerId = workerId || "";
  job.attempts = Number(job.attempts || 0) + 1;
  writeStore(store);
  return { ...job };
}

function completeJob(jobId, result) {
  const store = readStore();
  const job = store.jobQueue.find((entry) => entry.id === jobId);
  if (!job) return null;
  job.status = "completed";
  job.finishedAt = new Date().toISOString();
  job.result = result || {};
  writeStore(store);
  return { ...job };
}

function failJob(jobId, errorMessage) {
  const store = readStore();
  const job = store.jobQueue.find((entry) => entry.id === jobId);
  if (!job) return null;
  job.status = "failed";
  job.finishedAt = new Date().toISOString();
  job.lastError = errorMessage || "Unknown job error";
  writeStore(store);
  return { ...job };
}

function markScheduleRunResult(input) {
  const store = readStore();
  const schedule = store.schedules.find((entry) => entry.id === input.scheduleId);
  if (!schedule) return null;
  schedule.lastRunAt = new Date().toISOString();
  schedule.lastError = input.error || "";
  schedule.nextRunAt = computeNextRunIso(schedule.frequency, schedule.lastRunAt);
  schedule.updatedAt = new Date().toISOString();
  writeStore(store);
  return { ...schedule };
}

function listJobs(input = {}) {
  const store = readStore();
  const limit = Math.max(1, Math.min(300, Number(input.limit || 50)));
  return store.jobQueue
    .filter((job) => !input.userId || job.userId === input.userId)
    .sort((a, b) => new Date(b.queuedAt).getTime() - new Date(a.queuedAt).getTime())
    .slice(0, limit);
}

function updateWorkerHeartbeat(input) {
  const store = readStore();
  store.workerHeartbeat = {
    workerId: input.workerId || "",
    pid: input.pid || 0,
    lastSeenAt: new Date().toISOString(),
    status: input.status || "running",
    processed: Number(input.processed || 0),
    queued: Number(input.queued || 0),
    note: input.note || "",
  };
  writeStore(store);
  return store.workerHeartbeat;
}

function getWorkerStatus() {
  const store = readStore();
  const heartbeat = store.workerHeartbeat || null;
  const pendingJobs = store.jobQueue.filter((entry) => entry.status === "queued").length;
  const runningJobs = store.jobQueue.filter((entry) => entry.status === "running").length;
  return { heartbeat, pendingJobs, runningJobs };
}

function createConnector(input) {
  const store = readStore();
  const connector = {
    id: createId("conn"),
    userId: input.userId,
    userEmail: input.userEmail || "",
    organizationId: input.organizationId || "",
    name: input.name || "Untitled connector",
    type: input.type || "google-sheets",
    config: sanitizeConnectorConfigForStorage(input.config || {}),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  store.connectors.unshift(connector);

  appendAuditLog(store, {
    organizationId: connector.organizationId || "",
    userId: connector.userId,
    email: connector.userEmail,
    action: "connector.created",
    entityType: "connector",
    entityId: connector.id,
    details: `${connector.name} (${connector.type})`,
  });

  writeStore(store);
  return connector;
}

function listConnectorsByUser(userId, options = {}) {
  const store = readStore();
  const organizationId = options.organizationId || "";
  return store.connectors
    .filter((connector) => {
      if (organizationId) return connector.organizationId === organizationId;
      return connector.userId === userId;
    })
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .map((connector) => ({
      ...connector,
      config: redactConnectorConfig(connector.config || {}),
    }));
}

function getConnectorById(connectorId) {
  const store = readStore();
  const connector = store.connectors.find((entry) => entry.id === connectorId);
  if (!connector) return null;
  return {
    ...connector,
    config: hydrateConnectorConfig(connector.config || {}),
  };
}

function createDeliveryChannel(input) {
  const store = readStore();
  const channel = {
    id: createId("chan"),
    userId: input.userId,
    organizationId: input.organizationId || "",
    name: input.name || "Delivery channel",
    type: input.type || "email",
    config: input.config || {},
    active: input.active !== false,
    createdAt: new Date().toISOString(),
  };
  store.deliveryChannels.unshift(channel);
  writeStore(store);
  return channel;
}

function listDeliveryChannelsByUser(userId, options = {}) {
  const store = readStore();
  const organizationId = options.organizationId || "";
  return store.deliveryChannels
    .filter((channel) => {
      if (organizationId) return channel.organizationId === organizationId;
      return channel.userId === userId;
    })
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

function createRecipientGroup(input) {
  const store = readStore();
  const group = {
    id: createId("grp"),
    userId: input.userId,
    organizationId: input.organizationId || "",
    name: input.name || "Recipients",
    emails: safeArray(input.emails)
      .map((email) => String(email || "").trim().toLowerCase())
      .filter(Boolean),
    createdAt: new Date().toISOString(),
  };
  store.recipientGroups.unshift(group);
  writeStore(store);
  return group;
}

function listRecipientGroupsByUser(userId, options = {}) {
  const store = readStore();
  const organizationId = options.organizationId || "";
  return store.recipientGroups
    .filter((group) => {
      if (organizationId) return group.organizationId === organizationId;
      return group.userId === userId;
    })
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

function addDeliveryLog(input) {
  const store = readStore();
  const log = {
    id: createId("dlog"),
    userId: input.userId || "",
    organizationId: input.organizationId || "",
    reportId: input.reportId || "",
    channelId: input.channelId || "",
    channelType: input.channelType || "",
    recipientCount: Number(input.recipientCount || 0),
    status: input.status || "sent",
    message: input.message || "",
    createdAt: new Date().toISOString(),
  };
  store.deliveryLogs.unshift(log);
  if (store.deliveryLogs.length > 2000) {
    store.deliveryLogs = store.deliveryLogs.slice(0, 2000);
  }
  writeStore(store);
  return log;
}

function listDeliveryLogs(input = {}) {
  const store = readStore();
  const userId = input.userId || "";
  const organizationId = input.organizationId || "";
  const limit = Math.max(1, Math.min(500, Number(input.limit || 100)));
  return store.deliveryLogs
    .filter((log) => {
      if (organizationId) return log.organizationId === organizationId;
      if (userId) return log.userId === userId;
      return true;
    })
    .slice(0, limit);
}

function resolveRecipients(input = {}) {
  const store = readStore();
  const groupIds = safeArray(input.groupIds);
  const direct = safeArray(input.recipients)
    .map((email) => String(email || "").trim().toLowerCase())
    .filter(Boolean);
  const fromGroups = store.recipientGroups
    .filter((group) => groupIds.includes(group.id))
    .flatMap((group) => safeArray(group.emails));
  return Array.from(new Set([...direct, ...fromGroups]));
}

function createCustomTemplate(input) {
  const store = readStore();
  const template = {
    id: createId("tpl"),
    userId: input.userId,
    organizationId: input.organizationId || "",
    name: input.name || "Custom Template",
    description: input.description || "",
    requiredFields: safeArray(input.requiredFields),
    chartType: ["line", "bar", "pie"].includes(input.chartType) ? input.chartType : "line",
    reportDescriptor: input.reportDescriptor || "",
    chartLabel: input.chartLabel || "",
    sections: input.sections || {
      cover: true,
      narrative: true,
      chart: true,
      appendix: false,
    },
    styleOverrides: input.styleOverrides || {},
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  store.customTemplates.unshift(template);
  writeStore(store);
  return template;
}

function listCustomTemplates(input = {}) {
  const store = readStore();
  const userId = input.userId || "";
  const organizationId = input.organizationId || "";
  return store.customTemplates
    .filter((template) => {
      if (organizationId) return template.organizationId === organizationId;
      if (userId) return template.userId === userId;
      return true;
    })
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

function getCustomTemplateById(templateId) {
  const store = readStore();
  return store.customTemplates.find((template) => template.id === templateId) || null;
}

function updateCustomTemplate(input) {
  const store = readStore();
  const template = store.customTemplates.find((entry) => entry.id === input.id);
  if (!template) throw new Error("Template not found.");

  template.name = input.name || template.name;
  template.description = input.description || template.description;
  template.requiredFields = safeArray(input.requiredFields).length
    ? safeArray(input.requiredFields)
    : template.requiredFields;
  template.chartType = ["line", "bar", "pie"].includes(input.chartType)
    ? input.chartType
    : template.chartType;
  template.reportDescriptor = input.reportDescriptor || template.reportDescriptor;
  template.chartLabel = input.chartLabel || template.chartLabel;
  template.sections = input.sections || template.sections;
  template.styleOverrides = input.styleOverrides || template.styleOverrides;
  template.updatedAt = new Date().toISOString();

  writeStore(store);
  return template;
}

module.exports = {
  addDeliveryLog,
  addReportComment,
  addExcelVersion,
  addReport,
  appendAuditLog,
  asExcelVersionMeta,
  asReportMeta,
  buildReportRecord,
  claimNextJob,
  completeJob,
  computeNextRunIso,
  createConnector,
  createCustomTemplate,
  createDeliveryChannel,
  createExcelBranch,
  createId,
  createRecipientGroup,
  createSchedule,
  createShare,
  ensureEnterpriseContext,
  failJob,
  getConnectorById,
  getCustomTemplateById,
  getExcelVersionById,
  getEnterprisePolicy,
  getReportById,
  getShareWithReport,
  getUserRoleInOrg,
  getWorkerStatus,
  listAuditLogs,
  listConnectorsByUser,
  listCustomTemplates,
  listDeliveryChannelsByUser,
  listDeliveryLogs,
  listDueSchedules,
  listEnterpriseMembers,
  listExcelBranches,
  listExcelVersionsByUser,
  listJobs,
  listCommentSlaReminders,
  listRecipientGroupsByUser,
  listReportComments,
  listReportsByUser,
  listSchedulesByUser,
  listSharesForPrincipal,
  markScheduleRunResult,
  mergeExcelBranches,
  readStore,
  revokeShare,
  resolveRecipients,
  resolveShareRole,
  roleAtLeast,
  safeArray,
  switchExcelBranch,
  updateCustomTemplate,
  updateEnterprisePolicy,
  updateReportComment,
  updateReportWorkflow,
  updateSchedule,
  updateWorkerHeartbeat,
  upsertEnterpriseMember,
  writeStore,
  enqueueDueScheduleJobs,
};
