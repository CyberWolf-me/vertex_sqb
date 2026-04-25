const {
  createCustomTemplate,
  listCustomTemplates,
  updateCustomTemplate,
} = require("../../../lib/data-store");

export default async function handler(req, res) {
  if (req.method === "GET") {
    const userId = String(req.query.userId || "").trim();
    const organizationId = String(req.query.organizationId || "").trim();
    if (!userId) {
      return res.status(400).json({ error: "userId is required." });
    }
    return res.status(200).json({
      templates: listCustomTemplates({ userId, organizationId }),
    });
  }

  if (req.method === "POST") {
    try {
      const { userContext, enterpriseContext, ...payload } = req.body || {};
      if (!userContext?.id) {
        return res.status(400).json({ error: "userContext is required." });
      }
      const template = createCustomTemplate({
        userId: userContext.id,
        organizationId: enterpriseContext?.organizationId || "",
        ...payload,
      });
      return res.status(201).json({ template });
    } catch (error) {
      return res.status(500).json({ error: error.message || "Failed to create custom template." });
    }
  }

  if (req.method === "PATCH") {
    try {
      const { id, ...payload } = req.body || {};
      if (!id) {
        return res.status(400).json({ error: "template id is required." });
      }
      const template = updateCustomTemplate({ id, ...payload });
      return res.status(200).json({ template });
    } catch (error) {
      return res.status(500).json({ error: error.message || "Failed to update custom template." });
    }
  }

  return res.status(405).json({ error: "Method not allowed" });
}
