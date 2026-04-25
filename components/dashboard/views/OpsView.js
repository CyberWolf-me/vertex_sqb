export default function OpsView({
  channelName,
  setChannelName,
  channelType,
  setChannelType,
  channelDefaultEmails,
  setChannelDefaultEmails,
  channelWebhookUrl,
  setChannelWebhookUrl,
  handleCreateChannel,
  groupName,
  setGroupName,
  groupEmails,
  setGroupEmails,
  handleCreateGroup,
  sendReportId,
  setSendReportId,
  history,
  sendChannelIds,
  setSendChannelIds,
  toggleArrayValue,
  deliveryChannels,
  recipientGroups,
  sendGroupIds,
  setSendGroupIds,
  sendRecipients,
  setSendRecipients,
  handleManualSend,
  deliveryMessage,
  deliveryLogs,
  shareReportId,
  setShareReportId,
  shareEmails,
  setShareEmails,
  shareRole,
  setShareRole,
  allowAnyone,
  setAllowAnyone,
  handleCreateShareLink,
  shareMessage,
  shares,
  scheduleName,
  setScheduleName,
  scheduleFrequency,
  setScheduleFrequency,
  scheduleStartImmediately,
  setScheduleStartImmediately,
  scheduleChannelIds,
  setScheduleChannelIds,
  scheduleGroupIds,
  setScheduleGroupIds,
  scheduleRecipients,
  setScheduleRecipients,
  handleCreateSchedule,
  activeDataset,
  handleTriggerWorkerCycle,
  schedulerMessage,
  schedules,
  handleToggleSchedule,
  jobs,
}) {
  return (
    <>
      <section id="crm-enterprise" className="surface sectionCard">
        <h2>Delivery channels and logs</h2>
        <div className="inlineInputs">
          <label className="label compactLabel">
            Channel name
            <input value={channelName} onChange={(event) => setChannelName(event.target.value)} />
          </label>
          <label className="label compactLabel">
            Channel type
            <select value={channelType} onChange={(event) => setChannelType(event.target.value)}>
              <option value="email">Email (simulated)</option>
              <option value="slack">Slack webhook</option>
              <option value="teams">Teams webhook</option>
            </select>
          </label>
        </div>
        {channelType === "email" ? (
          <label className="label compactLabel">
            Default recipient emails
            <input
              value={channelDefaultEmails}
              onChange={(event) => setChannelDefaultEmails(event.target.value)}
              placeholder="ops@company.com, board@company.com"
            />
          </label>
        ) : (
          <label className="label compactLabel">
            Webhook URL
            <input value={channelWebhookUrl} onChange={(event) => setChannelWebhookUrl(event.target.value)} />
          </label>
        )}
        <button onClick={handleCreateChannel}>Create channel</button>

        <div className="inlineInputs">
          <label className="label compactLabel">
            Recipient group name
            <input value={groupName} onChange={(event) => setGroupName(event.target.value)} />
          </label>
          <label className="label compactLabel">
            Group emails
            <input
              value={groupEmails}
              onChange={(event) => setGroupEmails(event.target.value)}
              placeholder="leader@company.com, finance@company.com"
            />
          </label>
        </div>
        <button onClick={handleCreateGroup}>Create recipient group</button>

        <label className="label compactLabel">
          Manual delivery report
          <select value={sendReportId} onChange={(event) => setSendReportId(event.target.value)}>
            <option value="">Select report</option>
            {history.map((report) => (
              <option key={`send-${report.id}`} value={report.id}>
                {report.sourceFileName || report.title}
              </option>
            ))}
          </select>
        </label>
        <div className="multiSelectGroup">
          <p className="filterTitle">Channels</p>
          <div className="miniChips">
            {deliveryChannels.map((channel) => (
              <button
                key={channel.id}
                type="button"
                className={`chipToggle ${sendChannelIds.includes(channel.id) ? "active" : ""}`}
                onClick={() => setSendChannelIds((prev) => toggleArrayValue(prev, channel.id))}
              >
                {channel.name}
              </button>
            ))}
          </div>
        </div>
        <div className="multiSelectGroup">
          <p className="filterTitle">Recipient groups</p>
          <div className="miniChips">
            {recipientGroups.map((group) => (
              <button
                key={group.id}
                type="button"
                className={`chipToggle ${sendGroupIds.includes(group.id) ? "active" : ""}`}
                onClick={() => setSendGroupIds((prev) => toggleArrayValue(prev, group.id))}
              >
                {group.name}
              </button>
            ))}
          </div>
        </div>
        <label className="label compactLabel">
          Extra recipients
          <input value={sendRecipients} onChange={(event) => setSendRecipients(event.target.value)} />
        </label>
        <button onClick={handleManualSend}>Send now</button>
        {deliveryMessage && <p className="alert alertSuccess">{deliveryMessage}</p>}

        {!!deliveryLogs.length && (
          <div className="historyGrid">
            {deliveryLogs.slice(0, 12).map((log) => (
              <article key={log.id} className="historyCard">
                <div>
                  <h3>{log.channelType || "delivery"}</h3>
                  <p className="mutedText smallText">
                    Status: {log.status} | Recipients: {log.recipientCount} | {new Date(log.createdAt).toLocaleString()}
                  </p>
                  <p className="mutedText smallText">{log.message}</p>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="surface sectionCard">
        <h2>Share links</h2>
        <label className="label compactLabel">
          Report to share
          <select value={shareReportId} onChange={(event) => setShareReportId(event.target.value)}>
            <option value="">Select report</option>
            {history.map((report) => (
              <option key={report.id} value={report.id}>
                {report.sourceFileName || report.title} ({report.status || "draft"})
              </option>
            ))}
          </select>
        </label>
        <label className="label compactLabel">
          Member emails
          <input
            value={shareEmails}
            onChange={(event) => setShareEmails(event.target.value)}
            placeholder="analyst@company.com, manager@company.com"
          />
        </label>
        <div className="inlineInputs">
          <label className="label compactLabel">
            Role
            <select value={shareRole} onChange={(event) => setShareRole(event.target.value)}>
              <option value="viewer">Viewer</option>
              <option value="editor">Editor</option>
            </select>
          </label>
          <label className="label compactLabel checkboxLabel">
            <input type="checkbox" checked={allowAnyone} onChange={(event) => setAllowAnyone(event.target.checked)} />
            Anyone with link can view
          </label>
        </div>
        <button disabled={!shareReportId} onClick={handleCreateShareLink}>
          Create share link
        </button>
        {shareMessage && <p className="alert alertSuccess breakWord">{shareMessage}</p>}

        {!!shares.length && (
          <div className="historyGrid">
            {shares.map((share) => (
              <article key={share.id} className="historyCard">
                <div>
                  <h3>{share.reportTitle}</h3>
                  <p className="mutedText smallText">
                    {share.allowAnyone ? "Public viewer link" : "Restricted"} | {new Date(share.createdAt).toLocaleString()}
                  </p>
                </div>
                <div className="historyActions">
                  <a className="primaryLink" href={`/shared/${share.token}`} target="_blank" rel="noreferrer">
                    Open
                  </a>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="surface sectionCard">
        <h2>Scheduled auto-reports</h2>
        <div className="inlineInputs">
          <label className="label compactLabel">
            Schedule name
            <input value={scheduleName} onChange={(event) => setScheduleName(event.target.value)} />
          </label>
          <label className="label compactLabel">
            Frequency
            <select value={scheduleFrequency} onChange={(event) => setScheduleFrequency(event.target.value)}>
              <option value="daily">Daily</option>
              <option value="weekly">Weekly</option>
            </select>
          </label>
        </div>
        <label className="label compactLabel checkboxLabel">
          <input
            type="checkbox"
            checked={scheduleStartImmediately}
            onChange={(event) => setScheduleStartImmediately(event.target.checked)}
          />
          Run immediately after creation
        </label>
        <div className="multiSelectGroup">
          <p className="filterTitle">Delivery channels</p>
          <div className="miniChips">
            {deliveryChannels.map((channel) => (
              <button
                key={`sch-chan-${channel.id}`}
                type="button"
                className={`chipToggle ${scheduleChannelIds.includes(channel.id) ? "active" : ""}`}
                onClick={() => setScheduleChannelIds((prev) => toggleArrayValue(prev, channel.id))}
              >
                {channel.name}
              </button>
            ))}
          </div>
        </div>
        <div className="multiSelectGroup">
          <p className="filterTitle">Recipient groups</p>
          <div className="miniChips">
            {recipientGroups.map((group) => (
              <button
                key={`sch-group-${group.id}`}
                type="button"
                className={`chipToggle ${scheduleGroupIds.includes(group.id) ? "active" : ""}`}
                onClick={() => setScheduleGroupIds((prev) => toggleArrayValue(prev, group.id))}
              >
                {group.name}
              </button>
            ))}
          </div>
        </div>
        <label className="label compactLabel">
          Additional recipients
          <input value={scheduleRecipients} onChange={(event) => setScheduleRecipients(event.target.value)} />
        </label>
        <div className="actionRow">
          <button disabled={!activeDataset} onClick={handleCreateSchedule}>
            Create schedule
          </button>
          <button onClick={handleTriggerWorkerCycle}>Trigger worker cycle</button>
        </div>
        {schedulerMessage && <p className="alert alertSuccess">{schedulerMessage}</p>}

        {!!schedules.length && (
          <div className="historyGrid">
            {schedules.map((schedule) => (
              <article key={schedule.id} className="historyCard">
                <div>
                  <h3>{schedule.name}</h3>
                  <p className="mutedText smallText">
                    {schedule.frequency} | Next: {new Date(schedule.nextRunAt).toLocaleString()}
                  </p>
                  {schedule.lastRunAt && (
                    <p className="mutedText smallText">Last run: {new Date(schedule.lastRunAt).toLocaleString()}</p>
                  )}
                  {schedule.lastError && <p className="fieldError">{schedule.lastError}</p>}
                </div>
                <div className="historyActions">
                  <button type="button" onClick={() => handleToggleSchedule(schedule)}>
                    {schedule.active ? "Pause" : "Resume"}
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}

        {!!jobs.length && (
          <div className="historyGrid">
            {jobs.slice(0, 8).map((job) => (
              <article key={job.id} className="historyCard">
                <div>
                  <h3>Job {job.id.slice(-6)}</h3>
                  <p className="mutedText smallText">
                    Schedule: {job.scheduleId} | Status: {job.status}
                  </p>
                  <p className="mutedText smallText">{job.lastError || "No errors"}</p>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
