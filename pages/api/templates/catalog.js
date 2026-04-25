const { listAllTemplates } = require("../../../lib/template-catalog");

export default async function handler(req, res) {
  if (req.method !== "GET") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const userId = String(req.query.userId || "").trim();
  const organizationId = String(req.query.organizationId || "").trim();

  return res.status(200).json({
    templates: listAllTemplates({ userId, organizationId }),
  });
}
