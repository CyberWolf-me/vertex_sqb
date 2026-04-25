const { generateVertexInsights, getVertexCandidates } = require("../../lib/vertex-insights");

export default async function handler(req, res) {
  if (req.method !== "GET") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const project = process.env.GOOGLE_CLOUD_PROJECT || "";
    const location = process.env.GOOGLE_CLOUD_LOCATION || "us-central1";
    const model = process.env.VERTEX_MODEL || "gemini-1.5-flash";
    const keyPath = process.env.GOOGLE_APPLICATION_CREDENTIALS || "";
    const { models, locations } = getVertexCandidates();

    if (!project) {
      return res.status(400).json({
        ok: false,
        status: "missing_config",
        error: "GOOGLE_CLOUD_PROJECT is not configured.",
      });
    }

    const sampleRows = [
      { Date: "2026-05", Revenue: 210000, Expenses: 134000, Region: "US" },
      { Date: "2026-06", Revenue: 224000, Expenses: 139500, Region: "EU" },
    ];
    const sampleColumns = [
      { name: "Date" },
      { name: "Revenue" },
      { name: "Expenses" },
      { name: "Region" },
    ];
    const insights = await generateVertexInsights({
      templateName: "Health Check",
      title: "Vertex Connectivity Probe",
      rows: sampleRows,
      columns: sampleColumns,
    });

    return res.status(200).json({
      ok: true,
      status: "connected",
      project,
      location,
      model,
      candidateModels: models,
      candidateLocations: locations,
      hasCredentialsPath: Boolean(keyPath),
      sampleInsightCount: insights.length,
      sampleFirstInsight: insights[0] || "",
    });
  } catch (error) {
    return res.status(502).json({
      ok: false,
      status: "failed",
      error: error?.message || "Unknown Vertex error",
    });
  }
}
