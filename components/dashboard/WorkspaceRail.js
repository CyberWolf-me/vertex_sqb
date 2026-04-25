export default function WorkspaceRail({
  activeWorkspaceView,
  activeWorkspaceMeta,
  steps,
  currentStep,
  summaryStyle,
  setPreferredSummaryStyle,
  summaryStyles,
  selectedTemplateId,
  setSelectedTemplateId,
  templates,
  filterDateColumn,
  setFilterDateColumn,
  activeDataset,
  filterStartDate,
  setFilterStartDate,
  filterEndDate,
  setFilterEndDate,
  includeColumns,
  setIncludeColumns,
  excludeColumns,
  setExcludeColumns,
  toggleArrayValue,
  qualityRequiredColumns,
  setQualityRequiredColumns,
  qualityDuplicateKeys,
  setQualityDuplicateKeys,
  qualityMissingThreshold,
  setQualityMissingThreshold,
  qualityOutlierZ,
  setQualityOutlierZ,
  qualityBlockOnIssues,
  setQualityBlockOnIssues,
  branding,
  setBranding,
  brandPresets,
  vertexHealthQuery,
  workerStatus,
}) {
  return (
    <aside className="workspaceRail">
      <article className="surface railCard">
        <h2>Workflow</h2>
        <p className="mutedText">Track progress from source ingestion to governed delivery.</p>
        <ol className="stepList">
          {steps.map((step, idx) => (
            <li key={step} className={idx + 1 <= currentStep ? "active" : ""}>
              <span className="stepIndex">{idx + 1}</span>
              <span>{step}</span>
            </li>
          ))}
        </ol>
      </article>

      {activeWorkspaceView === "studio" ? (
        <>
          <article className="surface railCard">
            <h2>Output profile</h2>
            <label className="label compactLabel">
              Summary style
              <select value={summaryStyle} onChange={(event) => setPreferredSummaryStyle(event.target.value)}>
                {summaryStyles.map((style) => (
                  <option key={style.id} value={style.id}>
                    {style.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="label compactLabel">
              Template
              <select value={selectedTemplateId} onChange={(event) => setSelectedTemplateId(event.target.value)}>
                <option value="auto">Auto detect</option>
                {templates.map((template) => (
                  <option key={template.id} value={template.id}>
                    {template.name} {template.custom ? "(Custom)" : ""}
                  </option>
                ))}
              </select>
            </label>
          </article>

          <article className="surface railCard">
            <h2>Filters</h2>
            <label className="label compactLabel">
              Date column
              <select value={filterDateColumn} onChange={(event) => setFilterDateColumn(event.target.value)}>
                <option value="">None</option>
                {(activeDataset?.headers || []).map((header) => (
                  <option key={header} value={header}>
                    {header}
                  </option>
                ))}
              </select>
            </label>
            <div className="inlineInputs">
              <label className="label compactLabel">
                Start
                <input type="date" value={filterStartDate} onChange={(event) => setFilterStartDate(event.target.value)} />
              </label>
              <label className="label compactLabel">
                End
                <input type="date" value={filterEndDate} onChange={(event) => setFilterEndDate(event.target.value)} />
              </label>
            </div>
            <div className="columnFilterGroup">
              <p className="filterTitle">Include columns</p>
              <div className="miniChips">
                {(activeDataset?.headers || []).map((header) => (
                  <button
                    key={`include-${header}`}
                    type="button"
                    className={`chipToggle ${includeColumns.includes(header) ? "active" : ""}`}
                    onClick={() => setIncludeColumns((prev) => toggleArrayValue(prev, header))}
                  >
                    {header}
                  </button>
                ))}
              </div>
            </div>
            <div className="columnFilterGroup">
              <p className="filterTitle">Exclude columns</p>
              <div className="miniChips">
                {(activeDataset?.headers || []).map((header) => (
                  <button
                    key={`exclude-${header}`}
                    type="button"
                    className={`chipToggle ${excludeColumns.includes(header) ? "active" : ""}`}
                    onClick={() => setExcludeColumns((prev) => toggleArrayValue(prev, header))}
                  >
                    {header}
                  </button>
                ))}
              </div>
            </div>
          </article>

          <article className="surface railCard">
            <h2>Quality guardrails</h2>
            <label className="label compactLabel">
              Required columns
              <input
                value={qualityRequiredColumns}
                onChange={(event) => setQualityRequiredColumns(event.target.value)}
                placeholder="Revenue, Expenses"
              />
            </label>
            <label className="label compactLabel">
              Duplicate key columns
              <input
                value={qualityDuplicateKeys}
                onChange={(event) => setQualityDuplicateKeys(event.target.value)}
                placeholder="Date, Region"
              />
            </label>
            <div className="inlineInputs">
              <label className="label compactLabel">
                Max missing ratio
                <input
                  value={qualityMissingThreshold}
                  onChange={(event) => setQualityMissingThreshold(event.target.value)}
                  placeholder="0.2"
                />
              </label>
              <label className="label compactLabel">
                Outlier z-score
                <input
                  value={qualityOutlierZ}
                  onChange={(event) => setQualityOutlierZ(event.target.value)}
                  placeholder="3"
                />
              </label>
            </div>
            <label className="label compactLabel checkboxLabel">
              <input
                type="checkbox"
                checked={qualityBlockOnIssues}
                onChange={(event) => setQualityBlockOnIssues(event.target.checked)}
              />
              Block generation on high severity issues
            </label>
          </article>

          <article className="surface railCard">
            <h2>Branding</h2>
            <label className="label compactLabel">
              Style preset
              <select
                value={branding.stylePreset}
                onChange={(event) => setBranding((prev) => ({ ...prev, stylePreset: event.target.value }))}
              >
                {brandPresets.map((preset) => (
                  <option key={preset.id} value={preset.id}>
                    {preset.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="label compactLabel">
              Company name
              <input
                value={branding.companyName}
                onChange={(event) => setBranding((prev) => ({ ...prev, companyName: event.target.value }))}
              />
            </label>
            <label className="label compactLabel">
              Logo text
              <input
                value={branding.logoText}
                maxLength={4}
                onChange={(event) => setBranding((prev) => ({ ...prev, logoText: event.target.value }))}
              />
            </label>
          </article>
        </>
      ) : (
        <article className="surface railCard railCardFocus">
          <h2>{activeWorkspaceMeta.label}</h2>
          <p className="mutedText">
            {activeWorkspaceMeta.hint}. Use the workspace tabs to move between focused workflows.
          </p>
          <div className="chips">
            <span>AI: {vertexHealthQuery.data?.status || "unknown"}</span>
            <span>Worker: {workerStatus.heartbeat?.status || "unknown"}</span>
          </div>
        </article>
      )}
    </aside>
  );
}

