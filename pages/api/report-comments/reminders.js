const { listCommentSlaReminders } = require("../../../lib/data-store");

export default async function handler(req, res) {
  if (req.method !== "GET") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const organizationId = String(req.query.organizationId || "").trim();
  if (!organizationId) {
    return res.status(400).json({ error: "organizationId is required." });
  }

  return res.status(200).json({
    reminders: listCommentSlaReminders({ organizationId }),
  });
}
