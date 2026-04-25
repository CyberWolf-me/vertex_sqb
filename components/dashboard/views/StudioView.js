import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

export default function StudioView({
  activeDataset,
  selectedFiles,
  setSelectedFiles,
  loading,
  handleUploadAndProcess,
  handleRegenerateActive,
  runDueSchedules,
  session,
  enterpriseContext,
  parseError,
  generateError,
  globalMessage,
  parsedFiles,
  activeFileIndex,
  setActiveFileIndex,
  batchResults,
  connectorName,
  setConnectorName,
  connectorType,
  setConnectorType,
  connectorRowsJson,
  setConnectorRowsJson,
  connectorCsvUrl,
  setConnectorCsvUrl,
  connectorCsvText,
  setConnectorCsvText,
  connectorConfigJson,
  setConnectorConfigJson,
  connectorMappingJson,
  setConnectorMappingJson,
  handleCreateConnector,
  connectors,
  handleImportConnector,
  handleSyncConnector,
  handleRunDueConnectorSyncs,
  handleUpdateConnectorSchedule,
  handleUpdateConnectorMapping,
  connectorSyncMessage,
  workflowMetrics,
  semanticDistribution,
  activeExcelSourceKey,
  currentExcelBranch,
  setCurrentExcelBranch,
  excelBranches,
  handleCommitActiveDataset,
  handleSwitchExcelBranch,
  newExcelBranchName,
  setNewExcelBranchName,
  handleCreateExcelBranch,
  mergeSourceBranch,
  setMergeSourceBranch,
  mergeTargetBranch,
  setMergeTargetBranch,
  handleMergeExcelBranches,
  excelVersionMessage,
  excelBranchLoading,
  excelHistoryLoading,
  excelVersions,
  excelCompareLeftId,
  setExcelCompareLeftId,
  excelCompareRightId,
  setExcelCompareRightId,
  handleCompareExcelVersions,
  excelComparisonResult,
  handleLoadExcelSnapshot,
  history,
  pdfUrl,
  pdfName,
  detectedTemplateName,
  insightEngine,
  aiError,
  qualityReport,
  insights,
}) {
  return (
    <>
      <section id="crm-ingestion" className="surface sectionCard">
        <h2>Batch upload and processing</h2>
        <p className="mutedText">Upload one or multiple files, then process with governance enabled.</p>
        <div className="uploadRow">
          <input
            type="file"
            accept=".xlsx,.xls"
            multiple
            onChange={(event) => setSelectedFiles(Array.from(event.target.files || []))}
          />
          <button disabled={!selectedFiles.length || loading} onClick={handleUploadAndProcess}>
            {loading ? "Processing..." : "Upload + process"}
          </button>
          <button disabled={!activeDataset || loading} onClick={handleRegenerateActive}>
            {loading ? "Processing..." : "Re-generate active"}
          </button>
          <button onClick={() => runDueSchedules(session, enterpriseContext, false)}>Run due jobs now</button>
        </div>
        {parseError && <p className="alert alertError">{parseError}</p>}
        {generateError && <p className="alert alertError">{generateError}</p>}
        {globalMessage && <p className="alert alertSuccess">{globalMessage}</p>}

        {!!parsedFiles.length && (
          <label className="label compactLabel datasetSelector">
            Active dataset
            <select value={String(activeFileIndex)} onChange={(event) => setActiveFileIndex(Number(event.target.value))}>
              {parsedFiles.map((dataset, index) => (
                <option key={`${dataset.fileName}-${index}`} value={index}>
                  {dataset.fileName} ({dataset.rowCount} rows)
                </option>
              ))}
            </select>
          </label>
        )}

        {!!batchResults.length && (
          <div className="batchStatusGrid">
            {batchResults.map((result) => (
              <article key={`${result.fileName}-${result.status}`} className="batchStatusCard">
                <p>{result.fileName}</p>
                <strong>{result.status === "success" ? "Completed" : "Failed"}</strong>
                {result.error && <span className="fieldError">{result.error}</span>}
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="surface sectionCard">
        <h2>Source connectors</h2>
        <p className="mutedText">Create connectors for Google Sheets, S3, Snowflake, BigQuery, Postgres, CSV, or SQL JSON snapshots.</p>
        <div className="inlineInputs">
          <label className="label compactLabel">
            Connector name
            <input value={connectorName} onChange={(event) => setConnectorName(event.target.value)} />
          </label>
          <label className="label compactLabel">
            Type
            <select value={connectorType} onChange={(event) => setConnectorType(event.target.value)}>
              <option value="google-sheets">Google Sheets</option>
              <option value="s3-csv">S3 CSV</option>
              <option value="drive-csv">Drive CSV</option>
              <option value="sql">SQL</option>
              <option value="postgres">Postgres</option>
              <option value="bigquery">BigQuery</option>
              <option value="snowflake">Snowflake</option>
            </select>
          </label>
        </div>
        {connectorType === "sql" ? (
          <label className="label compactLabel">
            SQL rows JSON
            <textarea
              className="inputArea"
              value={connectorRowsJson}
              onChange={(event) => setConnectorRowsJson(event.target.value)}
              placeholder='[{"Date":"2026-01-01","Revenue":100}]'
            />
          </label>
        ) : ["s3-csv", "drive-csv"].includes(connectorType) ? (
          <>
            <label className="label compactLabel">
              CSV URL (optional)
              <input value={connectorCsvUrl} onChange={(event) => setConnectorCsvUrl(event.target.value)} />
            </label>
            <label className="label compactLabel">
              CSV text fallback
              <textarea
                className="inputArea"
                value={connectorCsvText}
                onChange={(event) => setConnectorCsvText(event.target.value)}
                placeholder="Date,Revenue"
              />
            </label>
          </>
        ) : (
          <label className="label compactLabel">
            Connector config JSON
            <textarea
              className="inputArea"
              value={connectorConfigJson}
              onChange={(event) => setConnectorConfigJson(event.target.value)}
              placeholder='{"query":"select * from table limit 200"}'
            />
          </label>
        )}
        <div className="actionRow">
          <button onClick={handleCreateConnector}>Create connector</button>
          <button type="button" onClick={handleRunDueConnectorSyncs}>
            Run due connector syncs
          </button>
        </div>
        <label className="label compactLabel">
          Column mapping JSON
          <textarea
            className="inputArea"
            value={connectorMappingJson}
            onChange={(event) => setConnectorMappingJson(event.target.value)}
            placeholder='{"Source Revenue":"revenue","Txn Date":"date"}'
          />
        </label>
        {connectorSyncMessage && <p className="alert alertSuccess">{connectorSyncMessage}</p>}

        {!!connectors.length && (
          <div className="historyGrid">
            {connectors.map((connector) => (
              <article key={connector.id} className="historyCard">
                <div>
                  <h3>{connector.name}</h3>
                  <p className="mutedText smallText">{connector.type}</p>
                  {connector.lastSyncAt && (
                    <p className="mutedText smallText">Last sync: {new Date(connector.lastSyncAt).toLocaleString()}</p>
                  )}
                  {connector.nextSyncAt && (
                    <p className="mutedText smallText">Next sync: {new Date(connector.nextSyncAt).toLocaleString()}</p>
                  )}
                  {!!connector?.driftAlerts?.length && (
                    <p className="fieldError">Schema drift alerts: {connector.driftAlerts.length}</p>
                  )}
                </div>
                <div className="historyActions">
                  <button type="button" onClick={() => handleImportConnector(connector.id)}>
                    Import dataset
                  </button>
                  <button type="button" onClick={() => handleSyncConnector(connector.id)}>
                    Sync now
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      handleUpdateConnectorSchedule(
                        connector.id,
                        !connector?.syncSchedule?.enabled,
                        connector?.syncSchedule?.frequency || "daily",
                      )
                    }
                  >
                    {connector?.syncSchedule?.enabled ? "Disable schedule" : "Enable daily schedule"}
                  </button>
                  <button type="button" onClick={() => handleUpdateConnectorMapping(connector.id)}>
                    Save mapping
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setConnectorMappingJson(
                        JSON.stringify(connector?.config?.columnMapping || {}, null, 2),
                      )
                    }
                  >
                    Load mapping
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="chartGrid">
        <article className="surface sectionCard">
          <h2>Pipeline metrics</h2>
          <div className="chartWrap">
            <ResponsiveContainer width="100%" height={230}>
              <BarChart data={workflowMetrics}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="label" />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="value" fill="#0a7d79" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </article>

        <article className="surface sectionCard">
          <h2>Column semantics</h2>
          <div className="chartWrap">
            <ResponsiveContainer width="100%" height={230}>
              <PieChart>
                <Pie data={semanticDistribution} dataKey="value" nameKey="name" outerRadius={84} label>
                  {semanticDistribution.map((entry, index) => (
                    <Cell key={entry.name} fill={["#0a7d79", "#3d5af1", "#00a6fb", "#f59e0b"][index % 4]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </article>
      </section>

      {activeDataset && (
        <section className="surface sectionCard">
          <h2>Dataset preview</h2>
          <div className="tableWrap">
            <table>
              <thead>
                <tr>
                  {activeDataset.headers.map((header) => (
                    <th key={header}>{header}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {activeDataset.preview.map((row, idx) => (
                  <tr key={idx}>
                    {activeDataset.headers.map((header) => (
                      <td key={`${idx}-${header}`}>{String(row[header] ?? "-")}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <section id="crm-data-vcs" className="surface sectionCard">
        <h2>Excel version control</h2>
        <p className="mutedText">Git-style snapshots and branch workflows for uploaded datasets.</p>
        <div className="inlineInputs">
          <label className="label compactLabel">
            Source key
            <input value={activeExcelSourceKey} readOnly />
          </label>
          <label className="label compactLabel">
            Current branch
            <select value={currentExcelBranch} onChange={(event) => setCurrentExcelBranch(event.target.value)}>
              {excelBranches.map((entry) => (
                <option key={entry.branch} value={entry.branch}>
                  {entry.branch} ({entry.commitCount})
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="actionRow">
          <button disabled={!activeDataset} onClick={handleCommitActiveDataset}>
            Commit active dataset
          </button>
          <button disabled={!activeExcelSourceKey || !currentExcelBranch} onClick={handleSwitchExcelBranch}>
            Switch branch
          </button>
        </div>
        <div className="inlineInputs">
          <label className="label compactLabel">
            New branch name
            <input value={newExcelBranchName} onChange={(event) => setNewExcelBranchName(event.target.value)} />
          </label>
          <label className="label compactLabel">
            Create from
            <input value={currentExcelBranch} readOnly />
          </label>
        </div>
        <button disabled={!activeExcelSourceKey || !newExcelBranchName.trim()} onClick={handleCreateExcelBranch}>
          Create branch
        </button>
        <div className="inlineInputs">
          <label className="label compactLabel">
            Merge source
            <select value={mergeSourceBranch} onChange={(event) => setMergeSourceBranch(event.target.value)}>
              <option value="">Select source</option>
              {excelBranches.map((entry) => (
                <option key={`merge-source-${entry.branch}`} value={entry.branch}>
                  {entry.branch}
                </option>
              ))}
            </select>
          </label>
          <label className="label compactLabel">
            Merge target
            <select value={mergeTargetBranch} onChange={(event) => setMergeTargetBranch(event.target.value)}>
              <option value="">Select target</option>
              {excelBranches.map((entry) => (
                <option key={`merge-target-${entry.branch}`} value={entry.branch}>
                  {entry.branch}
                </option>
              ))}
            </select>
          </label>
        </div>
        <button
          disabled={!mergeSourceBranch || !mergeTargetBranch || mergeSourceBranch === mergeTargetBranch}
          onClick={handleMergeExcelBranches}
        >
          Merge branches
        </button>
        {excelVersionMessage && <p className="alert alertSuccess">{excelVersionMessage}</p>}
        {excelBranchLoading && <p className="mutedText">Loading branch metadata...</p>}
        {excelHistoryLoading && <p className="mutedText">Loading excel version history...</p>}
        {!excelHistoryLoading && !excelVersions.length && <p className="mutedText">No dataset snapshots yet.</p>}

        {!!excelVersions.length && (
          <>
            <div className="inlineInputs">
              <label className="label compactLabel">
                Left snapshot
                <select value={excelCompareLeftId} onChange={(event) => setExcelCompareLeftId(event.target.value)}>
                  <option value="">Select</option>
                  {excelVersions.map((version) => (
                    <option key={`xls-left-${version.id}`} value={version.id}>
                      {version.sourceFileName} v{version.versionNumber}
                    </option>
                  ))}
                </select>
              </label>
              <label className="label compactLabel">
                Right snapshot
                <select value={excelCompareRightId} onChange={(event) => setExcelCompareRightId(event.target.value)}>
                  <option value="">Select</option>
                  {excelVersions.map((version) => (
                    <option key={`xls-right-${version.id}`} value={version.id}>
                      {version.sourceFileName} v{version.versionNumber}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <button onClick={handleCompareExcelVersions}>Compare snapshots</button>
            {excelComparisonResult && (
              <div className="insightPanel">
                <h3>Snapshot diff</h3>
                <ul>
                  {excelComparisonResult.bullets.map((bullet) => (
                    <li key={bullet}>{bullet}</li>
                  ))}
                </ul>
              </div>
            )}

            <div className="historyGrid">
              {excelVersions.map((version) => (
                <article key={version.id} className="historyCard">
                  <div>
                    <h3>
                      {version.sourceFileName} v{version.versionNumber}
                    </h3>
                    <p className="mutedText smallText">
                      Branch: {version.branch} | Rows: {version.rowCount} | Columns: {version.columnCount}
                    </p>
                    <p className="mutedText smallText">
                      Hash: {version.snapshotHash} | {new Date(version.createdAt).toLocaleString()}
                    </p>
                    {version.mergeSourceBranch && (
                      <p className="mutedText smallText">Merge from: {version.mergeSourceBranch}</p>
                    )}
                    <p className="mutedText smallText">{version.commitMessage}</p>
                  </div>
                  <div className="historyActions">
                    <button type="button" onClick={() => handleLoadExcelSnapshot(version.id)}>
                      Load snapshot
                    </button>
                    <button type="button" onClick={() => setExcelCompareLeftId(version.id)}>
                      Set left
                    </button>
                    <button type="button" onClick={() => setExcelCompareRightId(version.id)}>
                      Set right
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </>
        )}
      </section>

      {(activeDataset || history.length) && (
        <section className="surface sectionCard">
          <h2>Latest output</h2>
          <div className="actionRow">
            {pdfUrl && (
              <a className="primaryLink" href={pdfUrl} download={pdfName || "report.pdf"}>
                Download latest PDF
              </a>
            )}
          </div>
          <div className="metaList">
            {detectedTemplateName && <p className="alert alertSuccess">Template: {detectedTemplateName}</p>}
            {insightEngine && <p className="alert alertSuccess">Insight engine: {insightEngine}</p>}
            {aiError && <p className="alert alertError">AI issue: {aiError}</p>}
            {qualityReport?.issues?.length > 0 && (
              <p className="alert alertError">
                Quality issues: {qualityReport.issues.map((issue) => issue.message).join(" ")}
              </p>
            )}
          </div>
          {!!insights.length && (
            <div className="insightPanel">
              <h3>AI-assisted narrative</h3>
              <ul>
                {insights.map((insight) => (
                  <li key={insight}>{insight}</li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}
    </>
  );
}
