export default function ReportsView({
  historyLoading,
  history,
  handleDownloadFromHistory,
  setWorkflowReportId,
  setShareReportId,
  setSendReportId,
  workflowReportId,
  setWorkflowReviewers,
  workflowReviewers,
  workflowComment,
  setWorkflowComment,
  handleWorkflowAction,
  compareLeftId,
  setCompareLeftId,
  compareRightId,
  setCompareRightId,
  handleCompareReports,
  comparisonResult,
  reportComments,
  commentAnchorKey,
  setCommentAnchorKey,
  reportCommentText,
  setReportCommentText,
  reportCommentSlaHours,
  setReportCommentSlaHours,
  handleCreateReportComment,
  handleResolveReportComment,
  commentMessage,
  slaReminders,
}) {
  return (
    <>
      <section id="crm-history" className="surface sectionCard">
        <h2>Report history and approvals</h2>
        {historyLoading && <p className="mutedText">Loading report history...</p>}
        {!historyLoading && !history.length && <p className="mutedText">No reports yet.</p>}
        {!!history.length && (
          <div className="historyGrid">
            {history.map((report) => (
              <article key={report.id} className="historyCard">
                <div>
                  <h3>{report.title}</h3>
                  <p className="mutedText smallText">
                    {report.sourceFileName || "Manual"} | {report.templateName} | Status:{" "}
                    <strong>{report.status || "draft"}</strong>
                  </p>
                  <p className="mutedText smallText">
                    Rows: {report.filteredRowCount || report.rowCount} | {new Date(report.createdAt).toLocaleString()}
                  </p>
                </div>
                <div className="historyActions">
                  <button type="button" onClick={() => handleDownloadFromHistory(report.id)}>
                    Download
                  </button>
                  <button type="button" onClick={() => setWorkflowReportId(report.id)}>
                    Workflow
                  </button>
                  <button type="button" onClick={() => setShareReportId(report.id)}>
                    Share
                  </button>
                  <button type="button" onClick={() => setSendReportId(report.id)}>
                    Deliver
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <section id="crm-delivery" className="surface sectionCard">
        <h2>Approval workflow</h2>
        <label className="label compactLabel">
          Report
          <select value={workflowReportId} onChange={(event) => setWorkflowReportId(event.target.value)}>
            <option value="">Select report</option>
            {history.map((report) => (
              <option key={report.id} value={report.id}>
                {report.sourceFileName || report.title} ({report.status || "draft"})
              </option>
            ))}
          </select>
        </label>
        <label className="label compactLabel">
          Reviewers (comma separated)
          <input
            value={workflowReviewers}
            onChange={(event) => setWorkflowReviewers(event.target.value)}
            placeholder="reviewer1@company.com, reviewer2@company.com"
          />
        </label>
        <label className="label compactLabel">
          Comment
          <input value={workflowComment} onChange={(event) => setWorkflowComment(event.target.value)} />
        </label>
        <div className="actionRow">
          <button onClick={() => handleWorkflowAction("submit_for_review")}>Submit for review</button>
          <button onClick={() => handleWorkflowAction("approve")}>Approve</button>
          <button onClick={() => handleWorkflowAction("reject")}>Reject</button>
          <button onClick={() => handleWorkflowAction("publish")}>Publish</button>
          <button onClick={() => handleWorkflowAction("add_comment")}>Add comment</button>
        </div>
        <h3>Anchored comments</h3>
        <div className="inlineInputs">
          <label className="label compactLabel">
            Anchor
            <select value={commentAnchorKey} onChange={(event) => setCommentAnchorKey(event.target.value)}>
              <option value="cover">Cover</option>
              <option value="narrative">Narrative</option>
              <option value="chart">Chart</option>
              <option value="appendix">Appendix</option>
            </select>
          </label>
          <label className="label compactLabel">
            SLA (hours)
            <input
              type="number"
              min="1"
              value={reportCommentSlaHours}
              onChange={(event) => setReportCommentSlaHours(event.target.value)}
            />
          </label>
        </div>
        <label className="label compactLabel">
          Comment (supports mentions like @owner)
          <textarea
            className="inputArea"
            value={reportCommentText}
            onChange={(event) => setReportCommentText(event.target.value)}
            placeholder="Please validate chart scaling @finance.lead"
          />
        </label>
        <div className="actionRow">
          <button onClick={handleCreateReportComment}>Add anchored comment</button>
        </div>
        {commentMessage && <p className="alert alertSuccess">{commentMessage}</p>}
        {!!reportComments.length && (
          <div className="historyGrid">
            {reportComments.map((comment) => (
              <article key={comment.id} className="historyCard">
                <div>
                  <h3>{comment.anchorKey}</h3>
                  <p>{comment.content}</p>
                  <p className="mutedText smallText">
                    Status: {comment.status} | Due: {new Date(comment.dueAt).toLocaleString()}
                  </p>
                </div>
                {comment.status === "open" && (
                  <div className="historyActions">
                    <button type="button" onClick={() => handleResolveReportComment(comment.id)}>
                      Resolve
                    </button>
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </section>

      <section id="crm-schedules" className="surface sectionCard">
        <h2>Report comparison</h2>
        <div className="inlineInputs">
          <label className="label compactLabel">
            Left report
            <select value={compareLeftId} onChange={(event) => setCompareLeftId(event.target.value)}>
              <option value="">Select</option>
              {history.map((report) => (
                <option key={`left-${report.id}`} value={report.id}>
                  {report.sourceFileName || report.title}
                </option>
              ))}
            </select>
          </label>
          <label className="label compactLabel">
            Right report
            <select value={compareRightId} onChange={(event) => setCompareRightId(event.target.value)}>
              <option value="">Select</option>
              {history.map((report) => (
                <option key={`right-${report.id}`} value={report.id}>
                  {report.sourceFileName || report.title}
                </option>
              ))}
            </select>
          </label>
        </div>
        <button onClick={handleCompareReports}>Compare reports</button>
        {comparisonResult && (
          <div className="insightPanel">
            <h3>Comparison summary</h3>
            <ul>
              {comparisonResult.bullets.map((bullet) => (
                <li key={bullet}>{bullet}</li>
              ))}
            </ul>
            {!!comparisonResult?.insightDiffHighlights?.added?.length && (
              <>
                <h4>Added insight highlights</h4>
                <ul>
                  {comparisonResult.insightDiffHighlights.added.map((item) => (
                    <li key={`added-${item.value}`}>{item.value}</li>
                  ))}
                </ul>
              </>
            )}
            {!!comparisonResult?.insightDiffHighlights?.removed?.length && (
              <>
                <h4>Removed insight highlights</h4>
                <ul>
                  {comparisonResult.insightDiffHighlights.removed.map((item) => (
                    <li key={`removed-${item.value}`}>{item.value}</li>
                  ))}
                </ul>
              </>
            )}
          </div>
        )}
      </section>

      <section className="surface sectionCard">
        <h2>Approval SLA reminders</h2>
        {!slaReminders.length ? (
          <p className="mutedText">No overdue comment reminders.</p>
        ) : (
          <div className="historyGrid">
            {slaReminders.map((reminder) => (
              <article key={reminder.id} className="historyCard">
                <h3>{reminder.anchorKey}</h3>
                <p>{reminder.content}</p>
                <p className="fieldError">Overdue since: {new Date(reminder.dueAt).toLocaleString()}</p>
              </article>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
