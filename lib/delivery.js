const {
  addDeliveryLog,
  listDeliveryChannelsByUser,
  resolveRecipients,
} = require("./data-store");

async function sendSlackLikeWebhook(url, payload) {
  if (!url) {
    return { ok: false, message: "Missing webhook URL." };
  }
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!response.ok) {
      return { ok: false, message: `Webhook returned ${response.status}.` };
    }
    return { ok: true, message: "Webhook delivered." };
  } catch (error) {
    return { ok: false, message: error.message || "Webhook failed." };
  }
}

async function dispatchReportDeliveries(input) {
  const {
    userId,
    organizationId,
    report,
    deliveryConfig,
  } = input || {};

  const channelIds = Array.isArray(deliveryConfig?.channelIds)
    ? deliveryConfig.channelIds
    : [];
  const channels = listDeliveryChannelsByUser(userId, { organizationId }).filter(
    (channel) => channel.active !== false && channelIds.includes(channel.id),
  );

  const recipients = resolveRecipients({
    groupIds: deliveryConfig?.recipientGroupIds || [],
    recipients: deliveryConfig?.recipients || [],
  });

  const logs = [];
  for (const channel of channels) {
    if (channel.type === "email") {
      const log = addDeliveryLog({
        userId,
        organizationId,
        reportId: report.id,
        channelId: channel.id,
        channelType: "email",
        recipientCount: recipients.length,
        status: "simulated",
        message: `Simulated email delivery to ${recipients.length} recipient(s).`,
      });
      logs.push(log);
      continue;
    }

    if (channel.type === "slack" || channel.type === "teams") {
      const result = await sendSlackLikeWebhook(channel.config?.webhookUrl, {
        text: `Report ready: ${report.title} | Rows ${report.filteredRowCount || report.rowCount}`,
      });
      const log = addDeliveryLog({
        userId,
        organizationId,
        reportId: report.id,
        channelId: channel.id,
        channelType: channel.type,
        recipientCount: recipients.length,
        status: result.ok ? "sent" : "failed",
        message: result.message,
      });
      logs.push(log);
      continue;
    }

    const unsupported = addDeliveryLog({
      userId,
      organizationId,
      reportId: report.id,
      channelId: channel.id,
      channelType: channel.type,
      recipientCount: recipients.length,
      status: "failed",
      message: `Unsupported channel type: ${channel.type}`,
    });
    logs.push(unsupported);
  }

  return {
    channelCount: channels.length,
    recipientCount: recipients.length,
    logs,
  };
}

module.exports = {
  dispatchReportDeliveries,
};
