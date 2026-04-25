const { addReport } = require("../../lib/data-store");
const { generateReportArtifact } = require("../../lib/report-engine");

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const {
      rows,
      columns,
      templateId,
      templatePreference,
      mapping,
      title,
      summaryStyle,
      useAI = true,
      strictAI = false,
      branding,
      filters,
      userContext,
      sourceFileName,
      saveToHistory = true,
      scheduleId,
      qualityRules,
      autoPublish = false,
      enterpriseContext,
    } = req.body || {};

    const artifact = await generateReportArtifact({
      rows,
      columns,
      templateId,
      templatePreference,
      mapping,
      title,
      summaryStyle,
      useAI,
      strictAI,
      branding,
      filters,
      qualityRules,
      userId: userContext?.id || "",
      organizationId: enterpriseContext?.organizationId || "",
    });

    let reportId = "";
    if (saveToHistory && userContext?.id) {
      const saved = addReport({
        userId: userContext.id,
        userEmail: userContext.email || "",
        organizationId: enterpriseContext?.organizationId || "",
        workspaceId: enterpriseContext?.workspaceId || "",
        title: title || "Automated Report",
        templateId: artifact.detectedTemplate.id,
        templateName: artifact.detectedTemplate.name,
        summaryStyle: artifact.summaryStyle,
        sourceFileName: sourceFileName || "",
        rowCount: artifact.rowCount,
        filteredRowCount: artifact.filteredRowCount,
        insightCount: artifact.insights.length,
        insights: artifact.insights,
        insightEngine: artifact.insightEngine,
        aiError: artifact.aiError,
        branding: branding || null,
        filters: filters || null,
        filterStats: artifact.filterStats,
        qualityReport: artifact.qualityReport || null,
        scheduleId: scheduleId || "",
        filename: artifact.filename,
        pdfBase64: artifact.pdfBuffer.toString("base64"),
        autoPublish,
        actorUserId: userContext.id,
        actorEmail: userContext.email || "",
      });
      reportId = saved.id;
    }

    return res.status(200).json({
      insights: artifact.insights,
      insightEngine: artifact.insightEngine,
      aiError: artifact.aiError,
      summaryStyle: artifact.summaryStyle,
      suggestedMapping: artifact.suggestedMapping,
      detectedTemplate: artifact.detectedTemplate,
      pdfBase64: artifact.pdfBuffer.toString("base64"),
      filename: artifact.filename,
      reportId,
      rowCount: artifact.rowCount,
      filteredRowCount: artifact.filteredRowCount,
      filterStats: artifact.filterStats,
      qualityReport: artifact.qualityReport,
    });
  } catch (error) {
    return res.status(500).json({
      error: "Failed to generate report PDF.",
      details: error.message,
    });
  }
}
