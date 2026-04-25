import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/router";
import { getSession, logoutUser } from "../lib/auth";
import { useAppStore } from "../lib/useAppStore";
import SidebarNav from "../components/dashboard/SidebarNav";
import TopbarKpis from "../components/dashboard/TopbarKpis";
import WorkspaceBanner from "../components/dashboard/WorkspaceBanner";
import WorkspaceRail from "../components/dashboard/WorkspaceRail";
import WorkspaceMain from "../components/dashboard/WorkspaceMain";

const STEPS = ["Upload file", "Auto-analyze data", "Download readable PDF"];
const SUMMARY_STYLES = [
  { id: "balanced", label: "Balanced" },
  { id: "executive", label: "Executive Brief" },
  { id: "technical", label: "Technical Deep-Dive" },
  { id: "actionable", label: "Action Plan" },
];
const BRAND_PRESETS = [
  { id: "default", label: "Default" },
  { id: "slate", label: "Slate Corporate" },
  { id: "emerald", label: "Emerald Modern" },
  { id: "amber", label: "Amber Finance" },
];
const WORKSPACE_VIEWS = [
  { id: "studio", label: "Data Studio", hint: "Ingest, clean, and version data" },
  { id: "reports", label: "Reports", hint: "Approvals, history, and comparison" },
  { id: "ops", label: "Operations", hint: "Delivery channels and automations" },
  { id: "admin", label: "Admin", hint: "Templates and enterprise settings" },
];
const REPORT_TITLE = "Apex Bank Portfolio Intelligence Report";

function base64ToPdfUrl(pdfBase64) {
  if (!pdfBase64) return "";
  const binary = atob(pdfBase64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  const blob = new Blob([bytes], { type: "application/pdf" });
  return URL.createObjectURL(blob);
}

function triggerDownloadFromBase64(pdfBase64, filename) {
  const url = base64ToPdfUrl(pdfBase64);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename || "report.pdf";
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function parseCsvList(text) {
  return String(text || "")
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean);
}

function toggleArrayValue(values, value) {
  if (values.includes(value)) return values.filter((entry) => entry !== value);
  return [...values, value];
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

export default function Dashboard() {
  const router = useRouter();
  const summaryStyle = useAppStore((state) => state.preferredSummaryStyle);
  const setPreferredSummaryStyle = useAppStore((state) => state.setPreferredSummaryStyle);
  const schedulerRunningRef = useRef(false);

  const [session, setSession] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [activeWorkspaceView, setActiveWorkspaceView] = useState("studio");

  const [enterpriseContext, setEnterpriseContext] = useState({
    organizationId: "",
    organizationName: "",
    workspaceId: "",
    workspaceName: "",
    role: "viewer",
    policy: {
      ssoRequired: false,
      mfaRequired: false,
      retentionDays: 90,
    },
  });
  const [enterpriseMembers, setEnterpriseMembers] = useState([]);
  const [enterpriseAudit, setEnterpriseAudit] = useState([]);
  const [policyDraft, setPolicyDraft] = useState({
    ssoRequired: false,
    mfaRequired: false,
    retentionDays: 90,
  });
  const [newMemberEmail, setNewMemberEmail] = useState("");
  const [newMemberRole, setNewMemberRole] = useState("viewer");
  const [workerStatus, setWorkerStatus] = useState({ heartbeat: null, pendingJobs: 0, runningJobs: 0 });
  const [enterpriseMessage, setEnterpriseMessage] = useState("");

  const [selectedFiles, setSelectedFiles] = useState([]);
  const [parsedFiles, setParsedFiles] = useState([]);
  const [activeFileIndex, setActiveFileIndex] = useState(0);
  const [batchResults, setBatchResults] = useState([]);
  const [jobs, setJobs] = useState([]);

  const [loading, setLoading] = useState(false);
  const [parseError, setParseError] = useState("");
  const [generateError, setGenerateError] = useState("");
  const [globalMessage, setGlobalMessage] = useState("");

  const [insights, setInsights] = useState([]);
  const [pdfName, setPdfName] = useState("");
  const [pdfUrl, setPdfUrl] = useState("");
  const [detectedTemplateName, setDetectedTemplateName] = useState("");
  const [insightEngine, setInsightEngine] = useState("");
  const [aiError, setAiError] = useState("");
  const [qualityReport, setQualityReport] = useState(null);

  const [history, setHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [excelVersions, setExcelVersions] = useState([]);
  const [excelHistoryLoading, setExcelHistoryLoading] = useState(false);
  const [excelVersionMessage, setExcelVersionMessage] = useState("");
  const [selectedExcelSourceKey, setSelectedExcelSourceKey] = useState("");
  const [currentExcelBranch, setCurrentExcelBranch] = useState("main");
  const [excelBranches, setExcelBranches] = useState([]);
  const [excelBranchLoading, setExcelBranchLoading] = useState(false);
  const [newExcelBranchName, setNewExcelBranchName] = useState("feature");
  const [mergeSourceBranch, setMergeSourceBranch] = useState("");
  const [mergeTargetBranch, setMergeTargetBranch] = useState("main");
  const [shares, setShares] = useState([]);
  const [schedules, setSchedules] = useState([]);

  const [templates, setTemplates] = useState([]);
  const [selectedTemplateId, setSelectedTemplateId] = useState("auto");

  const [connectors, setConnectors] = useState([]);
  const [connectorName, setConnectorName] = useState("Finance Sheet Connector");
  const [connectorType, setConnectorType] = useState("google-sheets");
  const [connectorCsvText, setConnectorCsvText] = useState("");
  const [connectorCsvUrl, setConnectorCsvUrl] = useState("");
  const [connectorRowsJson, setConnectorRowsJson] = useState("");
  const [connectorConfigJson, setConnectorConfigJson] = useState("");
  const [connectorSyncMessage, setConnectorSyncMessage] = useState("");
  const [connectorMappingJson, setConnectorMappingJson] = useState("");

  const [filterDateColumn, setFilterDateColumn] = useState("");
  const [filterStartDate, setFilterStartDate] = useState("");
  const [filterEndDate, setFilterEndDate] = useState("");
  const [includeColumns, setIncludeColumns] = useState([]);
  const [excludeColumns, setExcludeColumns] = useState([]);

  const [qualityRequiredColumns, setQualityRequiredColumns] = useState("");
  const [qualityDuplicateKeys, setQualityDuplicateKeys] = useState("");
  const [qualityMissingThreshold, setQualityMissingThreshold] = useState("0.2");
  const [qualityOutlierZ, setQualityOutlierZ] = useState("3");
  const [qualityBlockOnIssues, setQualityBlockOnIssues] = useState(true);

  const [branding, setBranding] = useState({
    companyName: "Apex Bank",
    platformName: "Apex Bank Insight System",
    tagline: "Confidential Internal Banking Report",
    logoText: "AB",
    stylePreset: "default",
    primaryColor: "",
    accentColor: "",
    panelColor: "",
  });

  const [shareReportId, setShareReportId] = useState("");
  const [shareEmails, setShareEmails] = useState("");
  const [shareRole, setShareRole] = useState("viewer");
  const [allowAnyone, setAllowAnyone] = useState(false);
  const [shareMessage, setShareMessage] = useState("");

  const [workflowReportId, setWorkflowReportId] = useState("");
  const [workflowComment, setWorkflowComment] = useState("");
  const [workflowReviewers, setWorkflowReviewers] = useState("");
  const [commentAnchorKey, setCommentAnchorKey] = useState("narrative");
  const [reportCommentText, setReportCommentText] = useState("");
  const [reportCommentSlaHours, setReportCommentSlaHours] = useState("24");
  const [reportComments, setReportComments] = useState([]);
  const [commentMessage, setCommentMessage] = useState("");
  const [slaReminders, setSlaReminders] = useState([]);

  const [compareLeftId, setCompareLeftId] = useState("");
  const [compareRightId, setCompareRightId] = useState("");
  const [comparisonResult, setComparisonResult] = useState(null);
  const [excelCompareLeftId, setExcelCompareLeftId] = useState("");
  const [excelCompareRightId, setExcelCompareRightId] = useState("");
  const [excelComparisonResult, setExcelComparisonResult] = useState(null);

  const [deliveryChannels, setDeliveryChannels] = useState([]);
  const [recipientGroups, setRecipientGroups] = useState([]);
  const [deliveryLogs, setDeliveryLogs] = useState([]);
  const [channelName, setChannelName] = useState("Team Slack");
  const [channelType, setChannelType] = useState("slack");
  const [channelWebhookUrl, setChannelWebhookUrl] = useState("");
  const [channelDefaultEmails, setChannelDefaultEmails] = useState("");
  const [groupName, setGroupName] = useState("Leadership Team");
  const [groupEmails, setGroupEmails] = useState("");
  const [sendReportId, setSendReportId] = useState("");
  const [sendChannelIds, setSendChannelIds] = useState([]);
  const [sendGroupIds, setSendGroupIds] = useState([]);
  const [sendRecipients, setSendRecipients] = useState("");
  const [deliveryMessage, setDeliveryMessage] = useState("");

  const [scheduleName, setScheduleName] = useState("Daily Portfolio Digest");
  const [scheduleFrequency, setScheduleFrequency] = useState("daily");
  const [scheduleStartImmediately, setScheduleStartImmediately] = useState(false);
  const [scheduleChannelIds, setScheduleChannelIds] = useState([]);
  const [scheduleGroupIds, setScheduleGroupIds] = useState([]);
  const [scheduleRecipients, setScheduleRecipients] = useState("");
  const [schedulerMessage, setSchedulerMessage] = useState("");

  const [customTemplateName, setCustomTemplateName] = useState("Board Summary Template");
  const [customTemplateDescription, setCustomTemplateDescription] = useState("");
  const [customTemplateChartType, setCustomTemplateChartType] = useState("line");
  const [customTemplateRequiredFields, setCustomTemplateRequiredFields] = useState("");
  const [customTemplateDescriptor, setCustomTemplateDescriptor] = useState("");
  const [customTemplateChartLabel, setCustomTemplateChartLabel] = useState("");
  const [customTemplateMessage, setCustomTemplateMessage] = useState("");

  const vertexHealthQuery = useQuery({
    queryKey: ["vertex-health"],
    queryFn: async () => {
      const response = await fetch("/api/vertex-health");
      return response.json();
    },
    retry: false,
  });

  const activeDataset = parsedFiles[activeFileIndex] || null;
  const activeExcelSourceKey = useMemo(() => {
    if (selectedExcelSourceKey) return selectedExcelSourceKey;
    if (activeDataset?.sourceKey) return activeDataset.sourceKey;
    return normalizeSourceKey(activeDataset?.fileName || "");
  }, [selectedExcelSourceKey, activeDataset]);

  const semanticDistribution = useMemo(() => {
    if (!activeDataset?.columns?.length) return [];
    const byType = activeDataset.columns.reduce((accumulator, column) => {
      const key = column.semanticType || "unknown";
      accumulator[key] = (accumulator[key] || 0) + 1;
      return accumulator;
    }, {});
    return Object.entries(byType).map(([name, value]) => ({ name, value }));
  }, [activeDataset]);

  const workflowMetrics = useMemo(
    () => [
      { label: "Rows", value: activeDataset?.rowCount || 0 },
      { label: "Insights", value: insights.length || 0 },
      { label: "Columns", value: activeDataset?.columns?.length || 0 },
    ],
    [insights.length, activeDataset],
  );

  const currentStep = useMemo(() => {
    if (!parsedFiles.length) return 1;
    if (parsedFiles.length && !pdfUrl) return 2;
    return 3;
  }, [parsedFiles, pdfUrl]);

  const activeWorkspaceMeta =
    WORKSPACE_VIEWS.find((entry) => entry.id === activeWorkspaceView) || WORKSPACE_VIEWS[0];

  const isAdminOrOwner = ["admin", "owner"].includes(enterpriseContext.role);

  useEffect(() => {
    const activeSession = getSession();
    if (!activeSession) {
      router.replace("/login");
      return;
    }
    setSession(activeSession);
    setAuthLoading(false);
  }, [router]);

  useEffect(() => {
    return () => {
      if (pdfUrl) URL.revokeObjectURL(pdfUrl);
    };
  }, [pdfUrl]);

  useEffect(() => {
    if (!activeDataset?.columns?.length) return;
    const currentHeaders = new Set(activeDataset.headers || []);
    setIncludeColumns((prev) => prev.filter((column) => currentHeaders.has(column)));
    setExcludeColumns((prev) => prev.filter((column) => currentHeaders.has(column)));
    if (!filterDateColumn || !currentHeaders.has(filterDateColumn)) {
      const firstDateColumn =
        activeDataset.columns.find((column) => column.semanticType === "date")?.name || "";
      setFilterDateColumn(firstDateColumn);
    }
  }, [activeDataset, filterDateColumn]);

  useEffect(() => {
    if (!session?.id) return;
    initializePlatform(session);
  }, [session]);

  useEffect(() => {
    if (!activeDataset) return;
    const nextKey = activeDataset.sourceKey || normalizeSourceKey(activeDataset.fileName || "");
    if (nextKey && nextKey !== selectedExcelSourceKey) {
      setSelectedExcelSourceKey(nextKey);
    }
  }, [activeDataset, selectedExcelSourceKey]);

  useEffect(() => {
    if (!session?.id || !enterpriseContext.organizationId || !activeExcelSourceKey) return;
    loadExcelVersions(session.id, enterpriseContext.organizationId, {
      sourceKey: activeExcelSourceKey,
      branch: currentExcelBranch,
    });
    loadExcelBranches(session.id, enterpriseContext.organizationId, activeExcelSourceKey);
  }, [session, enterpriseContext.organizationId, activeExcelSourceKey, currentExcelBranch]);

  useEffect(() => {
    if (!excelBranches.length) return;
    const available = new Set(excelBranches.map((entry) => entry.branch));
    if (!mergeTargetBranch || !available.has(mergeTargetBranch)) {
      setMergeTargetBranch(
        available.has(currentExcelBranch) ? currentExcelBranch : excelBranches[0].branch,
      );
    }
    if (!mergeSourceBranch || !available.has(mergeSourceBranch) || mergeSourceBranch === mergeTargetBranch) {
      const fallback =
        excelBranches.find((entry) => entry.branch !== currentExcelBranch)?.branch ||
        excelBranches[0].branch;
      setMergeSourceBranch(fallback);
    }
  }, [excelBranches, currentExcelBranch, mergeSourceBranch, mergeTargetBranch]);

  useEffect(() => {
    if (!session?.id || !enterpriseContext.organizationId) return;
    const timer = setInterval(() => {
      loadWorkerStatus();
      loadSchedules(session.id, enterpriseContext.organizationId);
      loadDeliveryLogs(session.id, enterpriseContext.organizationId);
      loadCommentSlaReminders(enterpriseContext.organizationId);
    }, 60000);
    return () => clearInterval(timer);
  }, [session, enterpriseContext.organizationId]);

  useEffect(() => {
    if (!workflowReportId) return;
    loadReportComments(workflowReportId);
  }, [workflowReportId]);

  async function initializePlatform(sessionData) {
    try {
      const contextResponse = await fetch("/api/enterprise/context", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userContext: {
            id: sessionData.id,
            email: sessionData.email,
            fullName: sessionData.fullName,
          },
        }),
      });
      const contextPayload = await contextResponse.json();
      if (!contextResponse.ok) {
        throw new Error(contextPayload.error || "Failed to initialize enterprise context.");
      }

      setEnterpriseContext(contextPayload.context);
      setPolicyDraft(contextPayload.context.policy || policyDraft);
      setEnterpriseMembers(contextPayload.members || []);
      setEnterpriseAudit(contextPayload.recentAudit || []);

      const organizationId = contextPayload.context.organizationId;
      await Promise.all([
        loadHistory(sessionData.id, organizationId),
        loadExcelVersions(sessionData.id, organizationId),
        loadShares(sessionData, organizationId),
        loadSchedules(sessionData.id, organizationId),
        loadTemplates(sessionData.id, organizationId),
        loadConnectors(sessionData.id, organizationId),
        loadDeliveryChannels(sessionData.id, organizationId),
        loadRecipientGroups(sessionData.id, organizationId),
        loadDeliveryLogs(sessionData.id, organizationId),
        loadWorkerStatus(),
        loadCommentSlaReminders(organizationId),
      ]);

      runDueSchedules(sessionData, contextPayload.context, true);
    } catch (error) {
      setEnterpriseMessage(error.message);
    }
  }

  async function loadHistory(userId, organizationId) {
    setHistoryLoading(true);
    try {
      const params = new URLSearchParams({ userId, organizationId: organizationId || "" });
      const response = await fetch(`/api/report-history?${params.toString()}`);
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Failed to load report history.");
      setHistory(payload.reports || []);
    } catch (error) {
      setGenerateError(error.message);
    } finally {
      setHistoryLoading(false);
    }
  }

  async function loadExcelVersions(userId, organizationId, options = {}) {
    setExcelHistoryLoading(true);
    try {
      const params = new URLSearchParams({
        userId: userId || "",
        organizationId: organizationId || "",
      });
      if (options.sourceKey) params.set("sourceKey", options.sourceKey);
      if (options.branch) params.set("branch", options.branch);
      const response = await fetch(`/api/excel-history?${params.toString()}`);
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Failed to load excel history.");
      const versions = payload.versions || [];
      setExcelVersions(versions);
      if (!selectedExcelSourceKey && versions[0]?.sourceKey) {
        setSelectedExcelSourceKey(versions[0].sourceKey);
      }
    } catch (error) {
      setExcelVersionMessage(error.message);
    } finally {
      setExcelHistoryLoading(false);
    }
  }

  async function loadExcelBranches(userId, organizationId, sourceKey) {
    if (!sourceKey) {
      setExcelBranches([]);
      return;
    }
    setExcelBranchLoading(true);
    try {
      const params = new URLSearchParams({
        userId: userId || "",
        organizationId: organizationId || "",
        sourceKey: sourceKey || "",
      });
      const response = await fetch(`/api/excel-branches?${params.toString()}`);
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Failed to load excel branches.");
      const branches = payload.branches || [];
      setExcelBranches(branches);
      if (branches.length) {
        const exists = branches.some((entry) => entry.branch === currentExcelBranch);
        if (!exists) {
          const nextBranch = branches.find((entry) => entry.branch === "main")?.branch || branches[0].branch;
          setCurrentExcelBranch(nextBranch);
        }
        if (!mergeSourceBranch) {
          const candidate = branches.find((entry) => entry.branch !== currentExcelBranch)?.branch || branches[0].branch;
          setMergeSourceBranch(candidate);
        }
        if (!mergeTargetBranch) {
          setMergeTargetBranch(currentExcelBranch || "main");
        }
      }
    } catch (error) {
      setExcelVersionMessage(error.message);
    } finally {
      setExcelBranchLoading(false);
    }
  }

  async function loadShares(userCtx, organizationId) {
    const query = new URLSearchParams({
      userId: userCtx.id || "",
      email: userCtx.email || "",
      organizationId: organizationId || "",
    });
    const response = await fetch(`/api/share-links?${query.toString()}`);
    const payload = await response.json();
    if (!response.ok) return;
    setShares(payload.shares || []);
  }

  async function loadSchedules(userId, organizationId) {
    const query = new URLSearchParams({
      userId: userId || "",
      organizationId: organizationId || "",
    });
    const response = await fetch(`/api/schedules?${query.toString()}`);
    const payload = await response.json();
    if (!response.ok) return;
    setSchedules(payload.schedules || []);
    setJobs(payload.jobs || []);
  }

  async function loadTemplates(userId, organizationId) {
    const query = new URLSearchParams({
      userId: userId || "",
      organizationId: organizationId || "",
    });
    const response = await fetch(`/api/templates/catalog?${query.toString()}`);
    const payload = await response.json();
    if (!response.ok) return;
    setTemplates(payload.templates || []);
  }

  async function loadConnectors(userId, organizationId) {
    const query = new URLSearchParams({
      userId: userId || "",
      organizationId: organizationId || "",
    });
    const response = await fetch(`/api/connectors?${query.toString()}`);
    const payload = await response.json();
    if (!response.ok) return;
    setConnectors(payload.connectors || []);
  }

  async function loadDeliveryChannels(userId, organizationId) {
    const query = new URLSearchParams({
      userId: userId || "",
      organizationId: organizationId || "",
    });
    const response = await fetch(`/api/delivery/channels?${query.toString()}`);
    const payload = await response.json();
    if (!response.ok) return;
    setDeliveryChannels(payload.channels || []);
  }

  async function loadRecipientGroups(userId, organizationId) {
    const query = new URLSearchParams({
      userId: userId || "",
      organizationId: organizationId || "",
    });
    const response = await fetch(`/api/delivery/groups?${query.toString()}`);
    const payload = await response.json();
    if (!response.ok) return;
    setRecipientGroups(payload.groups || []);
  }

  async function loadDeliveryLogs(userId, organizationId) {
    const query = new URLSearchParams({
      userId: userId || "",
      organizationId: organizationId || "",
      limit: "120",
    });
    const response = await fetch(`/api/delivery/logs?${query.toString()}`);
    const payload = await response.json();
    if (!response.ok) return;
    setDeliveryLogs(payload.logs || []);
  }

  async function loadWorkerStatus() {
    const response = await fetch("/api/schedules/worker-status");
    const payload = await response.json();
    if (!response.ok) return;
    setWorkerStatus(payload);
  }

  async function loadReportComments(reportId) {
    const query = new URLSearchParams({ reportId });
    const response = await fetch(`/api/report-comments?${query.toString()}`);
    const payload = await response.json();
    if (!response.ok) return;
    setReportComments(payload.comments || []);
  }

  async function loadCommentSlaReminders(organizationId) {
    if (!organizationId) return;
    const query = new URLSearchParams({ organizationId });
    const response = await fetch(`/api/report-comments/reminders?${query.toString()}`);
    const payload = await response.json();
    if (!response.ok) return;
    setSlaReminders(payload.reminders || []);
  }

  function buildFiltersPayload() {
    return {
      dateColumn: filterDateColumn,
      startDate: filterStartDate,
      endDate: filterEndDate,
      includeColumns,
      excludeColumns,
    };
  }

  function buildBrandingPayload() {
    return {
      companyName: branding.companyName,
      platformName: branding.platformName,
      tagline: branding.tagline,
      logoText: branding.logoText,
      stylePreset: branding.stylePreset,
      primaryColor: branding.primaryColor,
      accentColor: branding.accentColor,
      panelColor: branding.panelColor,
    };
  }

  function buildQualityRules() {
    return {
      requiredColumns: parseCsvList(qualityRequiredColumns),
      duplicateKeyColumns: parseCsvList(qualityDuplicateKeys),
      maxMissingRatio: Number(qualityMissingThreshold || 0.2),
      outlierZScore: Number(qualityOutlierZ || 3),
      blockOnIssues: qualityBlockOnIssues,
    };
  }

  async function generateForDataset(dataset, options = {}) {
    const response = await fetch("/api/generate-report", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        rows: dataset.allRows,
        columns: dataset.columns,
        title: REPORT_TITLE,
        summaryStyle,
        templatePreference: selectedTemplateId,
        useAI: true,
        strictAI: true,
        filters: buildFiltersPayload(),
        qualityRules: buildQualityRules(),
        branding: buildBrandingPayload(),
        userContext: {
          id: session?.id,
          email: session?.email,
        },
        enterpriseContext: {
          organizationId: enterpriseContext.organizationId,
          workspaceId: enterpriseContext.workspaceId,
        },
        sourceFileName: dataset.fileName || "",
        saveToHistory: options.saveToHistory !== false,
        scheduleId: options.scheduleId || "",
        autoPublish: options.autoPublish || false,
      }),
    });

    const payload = await response.json();
    if (!response.ok) {
      throw new Error(payload.details || payload.error || "Failed to create report.");
    }

    const nextUrl = base64ToPdfUrl(payload.pdfBase64);
    setPdfUrl((previous) => {
      if (previous) URL.revokeObjectURL(previous);
      return nextUrl;
    });
    setPdfName(payload.filename);
    setInsights(payload.insights || []);
    setDetectedTemplateName(payload.detectedTemplate?.name || "Auto");
    setInsightEngine(payload.insightEngine || "vertex");
    setAiError(payload.aiError || "");
    setQualityReport(payload.qualityReport || null);

    return payload;
  }

  async function commitExcelVersion(dataset, options = {}) {
    if (!session?.id || !dataset) return null;
    const sourceKey = normalizeSourceKey(options.sourceKey || dataset.sourceKey || dataset.fileName || "dataset");
    const branch = options.branch || currentExcelBranch || "main";
    const response = await fetch("/api/excel-history", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        userId: session.id,
        userEmail: session.email,
        organizationId: enterpriseContext.organizationId,
        workspaceId: enterpriseContext.workspaceId,
        sourceFileName: dataset.fileName || "Workbook",
        sourceKey,
        sheetName: dataset.sheetName || "",
        commitMessage: options.commitMessage || `Manual snapshot ${dataset.fileName || "Workbook"}`,
        headers: dataset.headers || [],
        columns: dataset.columns || [],
        rows: dataset.allRows || [],
        rowCount: dataset.rowCount || dataset.allRows?.length || 0,
        columnCount: dataset.headers?.length || dataset.columns?.length || 0,
        branch,
        forceCreate: Boolean(options.forceCreate),
      }),
    });
    const payload = await response.json();
    if (!response.ok) throw new Error(payload.error || "Failed to create excel snapshot.");
    return payload.version || null;
  }

  async function handleUploadAndProcess() {
    if (!selectedFiles.length) return;
    setParseError("");
    setGenerateError("");
    setGlobalMessage("");
    setExcelVersionMessage("");
    setLoading(true);
    setBatchResults([]);

    try {
      const formData = new FormData();
      selectedFiles.forEach((file) => formData.append("file", file));
      formData.append("userId", session?.id || "");
      formData.append("userEmail", session?.email || "");
      formData.append("organizationId", enterpriseContext.organizationId || "");
      formData.append("workspaceId", enterpriseContext.workspaceId || "");
      formData.append("branch", currentExcelBranch || "main");
      formData.append("commitMessage", "Upload snapshot");
      const parseResponse = await fetch("/api/parse-excel", { method: "POST", body: formData });
      const parsePayload = await parseResponse.json();
      if (!parseResponse.ok) throw new Error(parsePayload.error || parsePayload.details || "Failed to parse upload.");

      const datasets = (parsePayload.files || []).map((dataset) => ({
        ...dataset,
        sourceKey: dataset.version?.sourceKey || normalizeSourceKey(dataset.fileName || "dataset"),
        branch: dataset.version?.branch || currentExcelBranch || "main",
      }));
      setParsedFiles(datasets);
      setActiveFileIndex(0);
      if (datasets[0]?.sourceKey) {
        setSelectedExcelSourceKey(datasets[0].sourceKey);
      }
      const createdVersions = datasets.filter((dataset) => dataset.version?.created).length;
      const duplicateVersions = datasets.filter(
        (dataset) => dataset.version && !dataset.version.created && !dataset.version.error,
      ).length;
      const erroredVersions = datasets.filter((dataset) => dataset.version?.error).length;
      if (createdVersions || duplicateVersions || erroredVersions) {
        const parts = [];
        if (createdVersions) parts.push(`${createdVersions} new snapshot${createdVersions > 1 ? "s" : ""}`);
        if (duplicateVersions) parts.push(`${duplicateVersions} unchanged snapshot${duplicateVersions > 1 ? "s" : ""}`);
        if (erroredVersions) parts.push(`${erroredVersions} failed snapshot${erroredVersions > 1 ? "s" : ""}`);
        setExcelVersionMessage(`Excel versioning: ${parts.join(", ")}.`);
      }

      const results = [];
      for (const dataset of datasets) {
        try {
          const generated = await generateForDataset(dataset, { saveToHistory: true, autoPublish: false });
          results.push({
            fileName: dataset.fileName,
            status: "success",
            reportId: generated.reportId,
            filteredRows: generated.filteredRowCount,
          });
        } catch (error) {
          results.push({ fileName: dataset.fileName, status: "failed", error: error.message });
        }
      }
      setBatchResults(results);
      const uploadedSourceKey = datasets[0]?.sourceKey || activeExcelSourceKey;
      await Promise.all([
        loadHistory(session.id, enterpriseContext.organizationId),
        loadExcelVersions(session.id, enterpriseContext.organizationId, {
          sourceKey: uploadedSourceKey,
          branch: currentExcelBranch,
        }),
        loadExcelBranches(session.id, enterpriseContext.organizationId, uploadedSourceKey),
      ]);
    } catch (error) {
      setParseError(error.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleRegenerateActive() {
    if (!activeDataset) return;
    setGenerateError("");
    setLoading(true);
    try {
      await generateForDataset(activeDataset, { saveToHistory: true, autoPublish: false });
      await loadHistory(session.id, enterpriseContext.organizationId);
    } catch (error) {
      setGenerateError(error.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleDownloadFromHistory(reportId) {
    try {
      const query = new URLSearchParams({
        userId: session.id,
        organizationId: enterpriseContext.organizationId,
      });
      const response = await fetch(`/api/report-history/${encodeURIComponent(reportId)}?${query.toString()}`);
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Could not download report.");
      triggerDownloadFromBase64(payload.report?.pdfBase64 || "", payload.report?.filename || "report.pdf");
    } catch (error) {
      setGenerateError(error.message);
    }
  }

  async function handleCreateConnector() {
    try {
      let config = {};
      if (connectorType === "sql") {
        config = { rowsJson: connectorRowsJson };
      } else if (["drive-csv", "s3-csv"].includes(connectorType)) {
        config = { csvText: connectorCsvText, csvUrl: connectorCsvUrl };
      } else if (connectorType === "google-sheets") {
        config = connectorConfigJson ? JSON.parse(connectorConfigJson) : {};
      } else {
        config = connectorConfigJson ? JSON.parse(connectorConfigJson) : {};
      }
      const response = await fetch("/api/connectors", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userContext: { id: session.id, email: session.email },
          enterpriseContext: { organizationId: enterpriseContext.organizationId },
          name: connectorName,
          type: connectorType,
          config,
        }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Failed to create connector.");
      setGlobalMessage(`Connector created: ${payload.connector.name}`);
      await loadConnectors(session.id, enterpriseContext.organizationId);
    } catch (error) {
      setGlobalMessage(error.message);
    }
  }

  async function handleImportConnector(connectorId) {
    try {
      const response = await fetch("/api/connectors/preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          connectorId,
          userContext: { id: session.id, email: session.email },
        }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Failed to import connector.");

      const dataset = {
        fileName: payload.fileName,
        sheetName: payload.sheetName,
        preview: payload.preview,
        columns: payload.columns,
        headers: payload.headers,
        rowCount: payload.rowCount,
        allRows: payload.allRows,
        sourceKey: normalizeSourceKey(payload.fileName || "dataset"),
        branch: currentExcelBranch || "main",
      };
      const nextIndex = parsedFiles.length;
      setParsedFiles((prev) => [...prev, dataset]);
      setActiveFileIndex(nextIndex);
      const version = await commitExcelVersion(dataset, {
        commitMessage: `Connector import ${dataset.fileName || "Dataset"}`,
      });
      if (version?.created) {
        setExcelVersionMessage(`Connector snapshot committed: ${version.sourceFileName} v${version.versionNumber}`);
      } else if (version) {
        setExcelVersionMessage(`No changes detected. Existing snapshot: ${version.sourceFileName} v${version.versionNumber}`);
      }
      await loadExcelVersions(session.id, enterpriseContext.organizationId, {
        sourceKey: dataset.sourceKey,
        branch: currentExcelBranch,
      });
      await loadExcelBranches(session.id, enterpriseContext.organizationId, dataset.sourceKey);
      setGlobalMessage(`Connector dataset imported: ${dataset.fileName}`);
    } catch (error) {
      setGlobalMessage(error.message);
    }
  }

  async function handleSyncConnector(connectorId) {
    try {
      const response = await fetch("/api/connectors/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          connectorId,
          userContext: { id: session.id, email: session.email },
          enterpriseContext: { organizationId: enterpriseContext.organizationId },
        }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Failed to sync connector.");
      const driftState = payload?.drift?.hasDrift ? "Schema drift detected." : "No schema drift.";
      setConnectorSyncMessage(`${payload.connector.name}: sync complete. ${driftState}`);
      await loadConnectors(session.id, enterpriseContext.organizationId);
    } catch (error) {
      setConnectorSyncMessage(error.message);
    }
  }

  async function handleRunDueConnectorSyncs() {
    try {
      const response = await fetch("/api/connectors/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          runDue: true,
          userContext: { id: session.id, email: session.email },
          enterpriseContext: { organizationId: enterpriseContext.organizationId },
        }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Failed to run due connector syncs.");
      setConnectorSyncMessage(`Connector sync cycle complete. Ran ${payload.ran} connector(s).`);
      await loadConnectors(session.id, enterpriseContext.organizationId);
    } catch (error) {
      setConnectorSyncMessage(error.message);
    }
  }

  async function handleUpdateConnectorSchedule(connectorId, enabled, frequency = "daily") {
    try {
      const response = await fetch("/api/connectors/schedule", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          connectorId,
          userContext: { id: session.id, email: session.email },
          enabled,
          frequency,
        }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Failed to update connector schedule.");
      setConnectorSyncMessage(
        `${payload.connector.name}: sync schedule ${enabled ? `enabled (${frequency})` : "disabled"}.`,
      );
      await loadConnectors(session.id, enterpriseContext.organizationId);
    } catch (error) {
      setConnectorSyncMessage(error.message);
    }
  }

  async function handleUpdateConnectorMapping(connectorId) {
    try {
      const columnMapping = connectorMappingJson ? JSON.parse(connectorMappingJson) : {};
      const response = await fetch("/api/connectors/mapping", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          connectorId,
          userContext: { id: session.id, email: session.email },
          columnMapping,
        }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Failed to update connector mapping.");
      setConnectorSyncMessage(`${payload.connector.name}: column mapping saved.`);
      await loadConnectors(session.id, enterpriseContext.organizationId);
    } catch (error) {
      setConnectorSyncMessage(error.message);
    }
  }

  async function handleCreateCustomTemplate() {
    try {
      const response = await fetch("/api/templates/custom", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userContext: { id: session.id },
          enterpriseContext: { organizationId: enterpriseContext.organizationId },
          name: customTemplateName,
          description: customTemplateDescription,
          chartType: customTemplateChartType,
          requiredFields: parseCsvList(customTemplateRequiredFields),
          reportDescriptor: customTemplateDescriptor,
          chartLabel: customTemplateChartLabel,
          sections: {
            cover: true,
            narrative: true,
            chart: true,
            appendix: false,
          },
        }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Failed to create custom template.");
      setCustomTemplateMessage(`Template created: ${payload.template.name}`);
      await loadTemplates(session.id, enterpriseContext.organizationId);
    } catch (error) {
      setCustomTemplateMessage(error.message);
    }
  }

  async function handleCreateShareLink() {
    if (!shareReportId) return;
    setShareMessage("");
    try {
      const members = parseCsvList(shareEmails).map((email) => ({ email, role: shareRole }));
      const response = await fetch("/api/share-links", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reportId: shareReportId,
          ownerUserId: session.id,
          ownerEmail: session.email,
          allowAnyone,
          members,
        }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Failed to create share link.");
      const link = `${window.location.origin}/shared/${payload.share.token}`;
      setShareMessage(`Share link created: ${link}`);
      await loadShares(session, enterpriseContext.organizationId);
    } catch (error) {
      setShareMessage(error.message);
    }
  }

  async function handleWorkflowAction(action) {
    if (!workflowReportId) return;
    try {
      const response = await fetch("/api/report-workflow", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reportId: workflowReportId,
          action,
          comment: workflowComment,
          reviewers: parseCsvList(workflowReviewers),
          userContext: { id: session.id, email: session.email },
        }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Workflow action failed.");
      setGlobalMessage(`Workflow updated: ${action}`);
      setWorkflowComment("");
      await loadHistory(session.id, enterpriseContext.organizationId);
    } catch (error) {
      setGlobalMessage(error.message);
    }
  }

  async function handleCompareReports() {
    if (!compareLeftId || !compareRightId) return;
    try {
      const query = new URLSearchParams({
        leftId: compareLeftId,
        rightId: compareRightId,
        userId: session.id,
        organizationId: enterpriseContext.organizationId,
      });
      const response = await fetch(`/api/report-compare?${query.toString()}`);
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Compare failed.");
      setComparisonResult(payload.comparison);
    } catch (error) {
      setGlobalMessage(error.message);
    }
  }

  async function handleCreateReportComment() {
    if (!workflowReportId || !reportCommentText.trim()) return;
    try {
      const response = await fetch("/api/report-comments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reportId: workflowReportId,
          authorUserId: session.id,
          authorEmail: session.email,
          anchorKey: commentAnchorKey,
          content: reportCommentText,
          slaHours: Number(reportCommentSlaHours || 24),
        }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Failed to add report comment.");
      setCommentMessage("Comment added.");
      setReportCommentText("");
      await loadReportComments(workflowReportId);
      await loadCommentSlaReminders(enterpriseContext.organizationId);
    } catch (error) {
      setCommentMessage(error.message);
    }
  }

  async function handleResolveReportComment(commentId) {
    try {
      const response = await fetch("/api/report-comments", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          commentId,
          status: "resolved",
          actorUserId: session.id,
          actorEmail: session.email,
        }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Failed to resolve comment.");
      setCommentMessage(`Comment resolved (${payload.comment.anchorKey}).`);
      await loadReportComments(workflowReportId);
      await loadCommentSlaReminders(enterpriseContext.organizationId);
    } catch (error) {
      setCommentMessage(error.message);
    }
  }

  async function handleCompareExcelVersions() {
    if (!excelCompareLeftId || !excelCompareRightId) return;
    try {
      const query = new URLSearchParams({
        leftId: excelCompareLeftId,
        rightId: excelCompareRightId,
        userId: session.id,
        organizationId: enterpriseContext.organizationId,
      });
      const response = await fetch(`/api/excel-compare?${query.toString()}`);
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Excel compare failed.");
      setExcelComparisonResult(payload.comparison);
    } catch (error) {
      setExcelVersionMessage(error.message);
    }
  }

  async function handleLoadExcelSnapshot(versionId) {
    if (!versionId) return;
    try {
      const query = new URLSearchParams({
        userId: session.id,
        organizationId: enterpriseContext.organizationId,
      });
      const response = await fetch(`/api/excel-history/${encodeURIComponent(versionId)}?${query.toString()}`);
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Could not load snapshot.");

      const version = payload.version || null;
      if (!version) throw new Error("Snapshot payload is empty.");
      const dataset = {
        fileName: version.sourceFileName || "Workbook",
        sheetName: version.sheetName || "",
        preview: version.preview || [],
        columns: version.columns || [],
        headers: version.headers || [],
        rowCount: version.rowCount || 0,
        allRows: version.rows || [],
        sourceKey: version.sourceKey || normalizeSourceKey(version.sourceFileName || "dataset"),
        branch: version.branch || "main",
      };
      setParsedFiles((prev) => [dataset, ...prev]);
      setActiveFileIndex(0);
      setSelectedExcelSourceKey(dataset.sourceKey);
      setCurrentExcelBranch(dataset.branch);
      setExcelVersionMessage(`Loaded snapshot ${version.sourceFileName} v${version.versionNumber} into active dataset.`);
    } catch (error) {
      setExcelVersionMessage(error.message);
    }
  }

  async function handleCommitActiveDataset() {
    if (!activeDataset) return;
    try {
      const version = await commitExcelVersion(activeDataset, {
        commitMessage: `Manual commit ${activeDataset.fileName || "Workbook"}`,
        sourceKey: activeExcelSourceKey,
        branch: currentExcelBranch,
      });
      if (version?.created) {
        setExcelVersionMessage(`Committed ${version.sourceFileName} v${version.versionNumber}.`);
      } else if (version) {
        setExcelVersionMessage(`No changes detected. Existing snapshot: ${version.sourceFileName} v${version.versionNumber}.`);
      }
      await loadExcelVersions(session.id, enterpriseContext.organizationId, {
        sourceKey: activeExcelSourceKey,
        branch: currentExcelBranch,
      });
      await loadExcelBranches(session.id, enterpriseContext.organizationId, activeExcelSourceKey);
    } catch (error) {
      setExcelVersionMessage(error.message);
    }
  }

  async function handleCreateExcelBranch() {
    if (!activeExcelSourceKey || !newExcelBranchName.trim()) return;
    try {
      const response = await fetch("/api/excel-branches", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: session.id,
          userEmail: session.email,
          organizationId: enterpriseContext.organizationId,
          workspaceId: enterpriseContext.workspaceId,
          sourceKey: activeExcelSourceKey,
          fromBranch: currentExcelBranch,
          newBranch: newExcelBranchName,
          commitMessage: `Create branch '${newExcelBranchName}' from '${currentExcelBranch}'`,
        }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Failed to create branch.");
      setCurrentExcelBranch(payload.branch?.branch || newExcelBranchName.trim().toLowerCase());
      setExcelVersionMessage(`Branch created: ${payload.branch?.branch || newExcelBranchName}.`);
      await loadExcelBranches(session.id, enterpriseContext.organizationId, activeExcelSourceKey);
      await loadExcelVersions(session.id, enterpriseContext.organizationId, {
        sourceKey: activeExcelSourceKey,
        branch: payload.branch?.branch || newExcelBranchName,
      });
    } catch (error) {
      setExcelVersionMessage(error.message);
    }
  }

  async function handleSwitchExcelBranch() {
    if (!activeExcelSourceKey || !currentExcelBranch) return;
    try {
      const response = await fetch("/api/excel-branches/switch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: session.id,
          userEmail: session.email,
          organizationId: enterpriseContext.organizationId,
          sourceKey: activeExcelSourceKey,
          branch: currentExcelBranch,
        }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Failed to switch branch.");
      const head = payload.head || null;
      if (head) {
        const dataset = {
          fileName: head.sourceFileName || "Workbook",
          sheetName: head.sheetName || "",
          preview: head.preview || [],
          columns: head.columns || [],
          headers: head.headers || [],
          rowCount: head.rowCount || 0,
          allRows: head.rows || [],
          sourceKey: head.sourceKey || activeExcelSourceKey,
          branch: payload.branch || currentExcelBranch,
        };
        setParsedFiles((prev) => [dataset, ...prev]);
        setActiveFileIndex(0);
      }
      setExcelVersionMessage(`Switched to branch '${payload.branch}'.`);
      await loadExcelVersions(session.id, enterpriseContext.organizationId, {
        sourceKey: activeExcelSourceKey,
        branch: payload.branch || currentExcelBranch,
      });
    } catch (error) {
      setExcelVersionMessage(error.message);
    }
  }

  async function handleMergeExcelBranches() {
    if (!activeExcelSourceKey || !mergeSourceBranch || !mergeTargetBranch) return;
    try {
      const response = await fetch("/api/excel-branches/merge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: session.id,
          userEmail: session.email,
          organizationId: enterpriseContext.organizationId,
          workspaceId: enterpriseContext.workspaceId,
          sourceKey: activeExcelSourceKey,
          sourceBranch: mergeSourceBranch,
          targetBranch: mergeTargetBranch,
        }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Failed to merge branches.");
      if (!payload.merged) {
        setExcelVersionMessage(`Merge skipped: branches are already aligned (${payload.targetBranch}).`);
      } else {
        setExcelVersionMessage(
          `Merged '${payload.sourceBranch}' into '${payload.targetBranch}' as v${payload.mergeCommit?.versionNumber}.`,
        );
      }
      setCurrentExcelBranch(payload.targetBranch || currentExcelBranch);
      await loadExcelBranches(session.id, enterpriseContext.organizationId, activeExcelSourceKey);
      await loadExcelVersions(session.id, enterpriseContext.organizationId, {
        sourceKey: activeExcelSourceKey,
        branch: payload.targetBranch || currentExcelBranch,
      });
    } catch (error) {
      setExcelVersionMessage(error.message);
    }
  }

  async function handleCreateChannel() {
    try {
      const response = await fetch("/api/delivery/channels", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userContext: { id: session.id },
          enterpriseContext: { organizationId: enterpriseContext.organizationId },
          name: channelName,
          type: channelType,
          config:
            channelType === "email"
              ? { defaultRecipients: parseCsvList(channelDefaultEmails) }
              : { webhookUrl: channelWebhookUrl },
        }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Failed to create channel.");
      setDeliveryMessage(`Channel created: ${payload.channel.name}`);
      await loadDeliveryChannels(session.id, enterpriseContext.organizationId);
    } catch (error) {
      setDeliveryMessage(error.message);
    }
  }

  async function handleCreateGroup() {
    try {
      const response = await fetch("/api/delivery/groups", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userContext: { id: session.id },
          enterpriseContext: { organizationId: enterpriseContext.organizationId },
          name: groupName,
          emails: parseCsvList(groupEmails),
        }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Failed to create group.");
      setDeliveryMessage(`Recipient group created: ${payload.group.name}`);
      await loadRecipientGroups(session.id, enterpriseContext.organizationId);
    } catch (error) {
      setDeliveryMessage(error.message);
    }
  }

  async function handleManualSend() {
    if (!sendReportId) return;
    try {
      const response = await fetch("/api/delivery/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userContext: { id: session.id },
          enterpriseContext: { organizationId: enterpriseContext.organizationId },
          reportId: sendReportId,
          deliveryConfig: {
            channelIds: sendChannelIds,
            recipientGroupIds: sendGroupIds,
            recipients: parseCsvList(sendRecipients),
          },
        }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Manual delivery failed.");
      setDeliveryMessage(
        `Delivered via ${payload.channelCount} channel(s) to ${payload.recipientCount} recipient(s).`,
      );
      await loadDeliveryLogs(session.id, enterpriseContext.organizationId);
    } catch (error) {
      setDeliveryMessage(error.message);
    }
  }

  async function handleCreateSchedule() {
    if (!activeDataset) return;
    try {
      const response = await fetch("/api/schedules", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userContext: { id: session.id, email: session.email },
          enterpriseContext: {
            organizationId: enterpriseContext.organizationId,
            workspaceId: enterpriseContext.workspaceId,
          },
          name: scheduleName,
          frequency: scheduleFrequency,
          sourceFileName: activeDataset.fileName || "",
          startImmediately: scheduleStartImmediately,
          payload: {
            rows: activeDataset.allRows,
            columns: activeDataset.columns,
            title: REPORT_TITLE,
            summaryStyle,
            templatePreference: selectedTemplateId,
            filters: buildFiltersPayload(),
            qualityRules: buildQualityRules(),
            branding: buildBrandingPayload(),
            sourceFileName: activeDataset.fileName || "",
          },
          deliveryConfig: {
            channelIds: scheduleChannelIds,
            recipientGroupIds: scheduleGroupIds,
            recipients: parseCsvList(scheduleRecipients),
          },
        }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Failed to create schedule.");
      setSchedulerMessage(`Schedule created: ${payload.schedule.name}`);
      await loadSchedules(session.id, enterpriseContext.organizationId);
    } catch (error) {
      setSchedulerMessage(error.message);
    }
  }

  async function handleToggleSchedule(schedule) {
    try {
      const response = await fetch("/api/schedules", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: schedule.id,
          userId: session.id,
          active: !schedule.active,
        }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Failed to update schedule.");
      setSchedulerMessage(`Schedule ${payload.schedule.active ? "resumed" : "paused"}.`);
      await loadSchedules(session.id, enterpriseContext.organizationId);
    } catch (error) {
      setSchedulerMessage(error.message);
    }
  }

  async function runDueSchedules(userCtx, enterpriseCtx, silent = false) {
    if (!userCtx?.id || schedulerRunningRef.current) return;
    schedulerRunningRef.current = true;
    try {
      const response = await fetch("/api/schedules/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userContext: { id: userCtx.id, email: userCtx.email },
          enterpriseContext: {
            organizationId: enterpriseCtx.organizationId || "",
            workspaceId: enterpriseCtx.workspaceId || "",
          },
        }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Scheduler run failed.");
      if (!silent) {
        setSchedulerMessage(payload.ran ? `Executed ${payload.ran} scheduled jobs.` : "No due jobs.");
      }
      await loadSchedules(userCtx.id, enterpriseCtx.organizationId);
      await loadHistory(userCtx.id, enterpriseCtx.organizationId);
      await loadDeliveryLogs(userCtx.id, enterpriseCtx.organizationId);
      await loadWorkerStatus();
    } catch (error) {
      if (!silent) setSchedulerMessage(error.message);
    } finally {
      schedulerRunningRef.current = false;
    }
  }

  async function handleTriggerWorkerCycle() {
    try {
      const response = await fetch("/api/schedules/worker-status", { method: "POST" });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Failed to trigger worker.");
      setWorkerStatus(payload);
      setEnterpriseMessage("Worker cycle triggered.");
      await loadSchedules(session.id, enterpriseContext.organizationId);
      await loadHistory(session.id, enterpriseContext.organizationId);
      await loadDeliveryLogs(session.id, enterpriseContext.organizationId);
    } catch (error) {
      setEnterpriseMessage(error.message);
    }
  }

  async function handleUpdatePolicy() {
    try {
      const response = await fetch("/api/enterprise/policies", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          organizationId: enterpriseContext.organizationId,
          actorUserId: session.id,
          actorEmail: session.email,
          ssoRequired: policyDraft.ssoRequired,
          mfaRequired: policyDraft.mfaRequired,
          retentionDays: Number(policyDraft.retentionDays || 90),
        }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Failed to update policy.");
      setEnterpriseContext((prev) => ({ ...prev, policy: payload.policy }));
      setEnterpriseMessage("Enterprise policy updated.");
    } catch (error) {
      setEnterpriseMessage(error.message);
    }
  }

  async function handleAddMember() {
    try {
      const response = await fetch("/api/enterprise/members", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          organizationId: enterpriseContext.organizationId,
          actorUserId: session.id,
          actorEmail: session.email,
          email: newMemberEmail,
          role: newMemberRole,
        }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Failed to add member.");
      setEnterpriseMessage(`Member upserted: ${payload.member.email}`);
      const membersResponse = await fetch(
        `/api/enterprise/members?organizationId=${encodeURIComponent(enterpriseContext.organizationId)}&userId=${encodeURIComponent(session.id)}&email=${encodeURIComponent(session.email)}`,
      );
      const membersPayload = await membersResponse.json();
      if (membersResponse.ok) setEnterpriseMembers(membersPayload.members || []);
      const auditResponse = await fetch(
        `/api/enterprise/audit?organizationId=${encodeURIComponent(enterpriseContext.organizationId)}&userId=${encodeURIComponent(session.id)}&email=${encodeURIComponent(session.email)}&limit=80`,
      );
      const auditPayload = await auditResponse.json();
      if (auditResponse.ok) setEnterpriseAudit(auditPayload.logs || []);
    } catch (error) {
      setEnterpriseMessage(error.message);
    }
  }

  function handleSignOut() {
    logoutUser();
    router.push("/login");
  }

  if (authLoading) {
    return (
      <main className="splashPage">
        <section className="splashCard">
          <p className="kicker">GridPilot</p>
          <h1>Loading dashboard</h1>
          <p className="mutedText">Preparing your enterprise workspace and analytics modules.</p>
          <div className="progressPulse" aria-hidden="true" />
        </section>
      </main>
    );
  }

  return (
    <main className="dashboardLayout crmDashboard">
      <div className="crmShell">
        <SidebarNav
          workspaceViews={WORKSPACE_VIEWS}
          activeWorkspaceView={activeWorkspaceView}
          onChangeView={setActiveWorkspaceView}
          workerStatus={workerStatus}
          enterpriseRole={enterpriseContext.role}
          onSignOut={handleSignOut}
        />

        <div className="crmContent">
          <TopbarKpis
            enterpriseContext={enterpriseContext}
            workerStatus={workerStatus}
            vertexHealthQuery={vertexHealthQuery}
            onRunDueJobs={() => runDueSchedules(session, enterpriseContext, false)}
            onTriggerWorker={handleTriggerWorkerCycle}
            onSignOut={handleSignOut}
            currentStep={currentStep}
            historyCount={history.length}
            excelSnapshotCount={excelVersions.length}
            activeScheduleCount={schedules.filter((schedule) => schedule.active).length}
            queuedJobs={workerStatus.pendingJobs || 0}
          />

          <WorkspaceBanner
            activeWorkspaceMeta={activeWorkspaceMeta}
            workspaceViews={WORKSPACE_VIEWS}
            activeWorkspaceView={activeWorkspaceView}
            onChangeView={setActiveWorkspaceView}
          />

          <section className="workspaceGrid">
            <WorkspaceRail
              activeWorkspaceView={activeWorkspaceView}
              activeWorkspaceMeta={activeWorkspaceMeta}
              steps={STEPS}
              currentStep={currentStep}
              summaryStyle={summaryStyle}
              setPreferredSummaryStyle={setPreferredSummaryStyle}
              summaryStyles={SUMMARY_STYLES}
              selectedTemplateId={selectedTemplateId}
              setSelectedTemplateId={setSelectedTemplateId}
              templates={templates}
              filterDateColumn={filterDateColumn}
              setFilterDateColumn={setFilterDateColumn}
              activeDataset={activeDataset}
              filterStartDate={filterStartDate}
              setFilterStartDate={setFilterStartDate}
              filterEndDate={filterEndDate}
              setFilterEndDate={setFilterEndDate}
              includeColumns={includeColumns}
              setIncludeColumns={setIncludeColumns}
              excludeColumns={excludeColumns}
              setExcludeColumns={setExcludeColumns}
              toggleArrayValue={toggleArrayValue}
              qualityRequiredColumns={qualityRequiredColumns}
              setQualityRequiredColumns={setQualityRequiredColumns}
              qualityDuplicateKeys={qualityDuplicateKeys}
              setQualityDuplicateKeys={setQualityDuplicateKeys}
              qualityMissingThreshold={qualityMissingThreshold}
              setQualityMissingThreshold={setQualityMissingThreshold}
              qualityOutlierZ={qualityOutlierZ}
              setQualityOutlierZ={setQualityOutlierZ}
              qualityBlockOnIssues={qualityBlockOnIssues}
              setQualityBlockOnIssues={setQualityBlockOnIssues}
              branding={branding}
              setBranding={setBranding}
              brandPresets={BRAND_PRESETS}
              vertexHealthQuery={vertexHealthQuery}
              workerStatus={workerStatus}
            />

            <WorkspaceMain
              activeWorkspaceView={activeWorkspaceView}
              activeDataset={activeDataset}
              selectedFiles={selectedFiles}
              setSelectedFiles={setSelectedFiles}
              loading={loading}
              handleUploadAndProcess={handleUploadAndProcess}
              handleRegenerateActive={handleRegenerateActive}
              runDueSchedules={runDueSchedules}
              session={session}
              enterpriseContext={enterpriseContext}
              parseError={parseError}
              generateError={generateError}
              globalMessage={globalMessage}
              parsedFiles={parsedFiles}
              activeFileIndex={activeFileIndex}
              setActiveFileIndex={setActiveFileIndex}
              batchResults={batchResults}
              connectorName={connectorName}
              setConnectorName={setConnectorName}
              connectorType={connectorType}
              setConnectorType={setConnectorType}
              connectorRowsJson={connectorRowsJson}
              setConnectorRowsJson={setConnectorRowsJson}
              connectorCsvUrl={connectorCsvUrl}
              setConnectorCsvUrl={setConnectorCsvUrl}
              connectorCsvText={connectorCsvText}
              setConnectorCsvText={setConnectorCsvText}
              connectorConfigJson={connectorConfigJson}
              setConnectorConfigJson={setConnectorConfigJson}
              connectorMappingJson={connectorMappingJson}
              setConnectorMappingJson={setConnectorMappingJson}
              handleCreateConnector={handleCreateConnector}
              connectors={connectors}
              handleImportConnector={handleImportConnector}
              handleSyncConnector={handleSyncConnector}
              handleRunDueConnectorSyncs={handleRunDueConnectorSyncs}
              handleUpdateConnectorSchedule={handleUpdateConnectorSchedule}
              handleUpdateConnectorMapping={handleUpdateConnectorMapping}
              connectorSyncMessage={connectorSyncMessage}
              workflowMetrics={workflowMetrics}
              semanticDistribution={semanticDistribution}
              activeExcelSourceKey={activeExcelSourceKey}
              currentExcelBranch={currentExcelBranch}
              setCurrentExcelBranch={setCurrentExcelBranch}
              excelBranches={excelBranches}
              handleCommitActiveDataset={handleCommitActiveDataset}
              handleSwitchExcelBranch={handleSwitchExcelBranch}
              newExcelBranchName={newExcelBranchName}
              setNewExcelBranchName={setNewExcelBranchName}
              handleCreateExcelBranch={handleCreateExcelBranch}
              mergeSourceBranch={mergeSourceBranch}
              setMergeSourceBranch={setMergeSourceBranch}
              mergeTargetBranch={mergeTargetBranch}
              setMergeTargetBranch={setMergeTargetBranch}
              handleMergeExcelBranches={handleMergeExcelBranches}
              excelVersionMessage={excelVersionMessage}
              excelBranchLoading={excelBranchLoading}
              excelHistoryLoading={excelHistoryLoading}
              excelVersions={excelVersions}
              excelCompareLeftId={excelCompareLeftId}
              setExcelCompareLeftId={setExcelCompareLeftId}
              excelCompareRightId={excelCompareRightId}
              setExcelCompareRightId={setExcelCompareRightId}
              handleCompareExcelVersions={handleCompareExcelVersions}
              excelComparisonResult={excelComparisonResult}
              handleLoadExcelSnapshot={handleLoadExcelSnapshot}
              history={history}
              pdfUrl={pdfUrl}
              pdfName={pdfName}
              detectedTemplateName={detectedTemplateName}
              insightEngine={insightEngine}
              aiError={aiError}
              qualityReport={qualityReport}
              insights={insights}
              historyLoading={historyLoading}
              handleDownloadFromHistory={handleDownloadFromHistory}
              setWorkflowReportId={setWorkflowReportId}
              setShareReportId={setShareReportId}
              setSendReportId={setSendReportId}
              workflowReportId={workflowReportId}
              setWorkflowReviewers={setWorkflowReviewers}
              workflowReviewers={workflowReviewers}
              workflowComment={workflowComment}
              setWorkflowComment={setWorkflowComment}
              handleWorkflowAction={handleWorkflowAction}
              compareLeftId={compareLeftId}
              setCompareLeftId={setCompareLeftId}
              compareRightId={compareRightId}
              setCompareRightId={setCompareRightId}
              handleCompareReports={handleCompareReports}
              comparisonResult={comparisonResult}
              reportComments={reportComments}
              commentAnchorKey={commentAnchorKey}
              setCommentAnchorKey={setCommentAnchorKey}
              reportCommentText={reportCommentText}
              setReportCommentText={setReportCommentText}
              reportCommentSlaHours={reportCommentSlaHours}
              setReportCommentSlaHours={setReportCommentSlaHours}
              handleCreateReportComment={handleCreateReportComment}
              handleResolveReportComment={handleResolveReportComment}
              commentMessage={commentMessage}
              slaReminders={slaReminders}
              channelName={channelName}
              setChannelName={setChannelName}
              channelType={channelType}
              setChannelType={setChannelType}
              channelDefaultEmails={channelDefaultEmails}
              setChannelDefaultEmails={setChannelDefaultEmails}
              channelWebhookUrl={channelWebhookUrl}
              setChannelWebhookUrl={setChannelWebhookUrl}
              handleCreateChannel={handleCreateChannel}
              groupName={groupName}
              setGroupName={setGroupName}
              groupEmails={groupEmails}
              setGroupEmails={setGroupEmails}
              handleCreateGroup={handleCreateGroup}
              sendReportId={sendReportId}
              sendChannelIds={sendChannelIds}
              setSendChannelIds={setSendChannelIds}
              toggleArrayValue={toggleArrayValue}
              deliveryChannels={deliveryChannels}
              recipientGroups={recipientGroups}
              sendGroupIds={sendGroupIds}
              setSendGroupIds={setSendGroupIds}
              sendRecipients={sendRecipients}
              setSendRecipients={setSendRecipients}
              handleManualSend={handleManualSend}
              deliveryMessage={deliveryMessage}
              deliveryLogs={deliveryLogs}
              shareReportId={shareReportId}
              setShareRole={setShareRole}
              shareRole={shareRole}
              shareEmails={shareEmails}
              setShareEmails={setShareEmails}
              allowAnyone={allowAnyone}
              setAllowAnyone={setAllowAnyone}
              handleCreateShareLink={handleCreateShareLink}
              shareMessage={shareMessage}
              shares={shares}
              scheduleName={scheduleName}
              setScheduleName={setScheduleName}
              scheduleFrequency={scheduleFrequency}
              setScheduleFrequency={setScheduleFrequency}
              scheduleStartImmediately={scheduleStartImmediately}
              setScheduleStartImmediately={setScheduleStartImmediately}
              scheduleChannelIds={scheduleChannelIds}
              setScheduleChannelIds={setScheduleChannelIds}
              scheduleGroupIds={scheduleGroupIds}
              setScheduleGroupIds={setScheduleGroupIds}
              scheduleRecipients={scheduleRecipients}
              setScheduleRecipients={setScheduleRecipients}
              handleCreateSchedule={handleCreateSchedule}
              handleTriggerWorkerCycle={handleTriggerWorkerCycle}
              schedulerMessage={schedulerMessage}
              schedules={schedules}
              handleToggleSchedule={handleToggleSchedule}
              jobs={jobs}
              customTemplateName={customTemplateName}
              setCustomTemplateName={setCustomTemplateName}
              customTemplateDescription={customTemplateDescription}
              setCustomTemplateDescription={setCustomTemplateDescription}
              customTemplateChartType={customTemplateChartType}
              setCustomTemplateChartType={setCustomTemplateChartType}
              customTemplateRequiredFields={customTemplateRequiredFields}
              setCustomTemplateRequiredFields={setCustomTemplateRequiredFields}
              customTemplateDescriptor={customTemplateDescriptor}
              setCustomTemplateDescriptor={setCustomTemplateDescriptor}
              customTemplateChartLabel={customTemplateChartLabel}
              setCustomTemplateChartLabel={setCustomTemplateChartLabel}
              handleCreateCustomTemplate={handleCreateCustomTemplate}
              customTemplateMessage={customTemplateMessage}
              enterpriseContextRole={enterpriseContext}
              policyDraft={policyDraft}
              setPolicyDraft={setPolicyDraft}
              isAdminOrOwner={isAdminOrOwner}
              handleUpdatePolicy={handleUpdatePolicy}
              newMemberEmail={newMemberEmail}
              setNewMemberEmail={setNewMemberEmail}
              newMemberRole={newMemberRole}
              setNewMemberRole={setNewMemberRole}
              handleAddMember={handleAddMember}
              enterpriseMessage={enterpriseMessage}
              enterpriseMembers={enterpriseMembers}
              enterpriseAudit={enterpriseAudit}
            />
          </section>
        </div>
      </div>
    </main>
  );
}
