export default function AdminView({
  customTemplateName,
  setCustomTemplateName,
  customTemplateDescription,
  setCustomTemplateDescription,
  customTemplateChartType,
  setCustomTemplateChartType,
  customTemplateRequiredFields,
  setCustomTemplateRequiredFields,
  customTemplateDescriptor,
  setCustomTemplateDescriptor,
  customTemplateChartLabel,
  setCustomTemplateChartLabel,
  handleCreateCustomTemplate,
  customTemplateMessage,
  enterpriseContextRole,
  policyDraft,
  setPolicyDraft,
  isAdminOrOwner,
  handleUpdatePolicy,
  newMemberEmail,
  setNewMemberEmail,
  newMemberRole,
  setNewMemberRole,
  handleAddMember,
  enterpriseMessage,
  enterpriseMembers,
  enterpriseAudit,
}) {
  return (
    <>
      <section className="surface sectionCard">
        <h2>Custom template builder</h2>
        <label className="label compactLabel">
          Template name
          <input value={customTemplateName} onChange={(event) => setCustomTemplateName(event.target.value)} />
        </label>
        <label className="label compactLabel">
          Description
          <input value={customTemplateDescription} onChange={(event) => setCustomTemplateDescription(event.target.value)} />
        </label>
        <div className="inlineInputs">
          <label className="label compactLabel">
            Chart type
            <select value={customTemplateChartType} onChange={(event) => setCustomTemplateChartType(event.target.value)}>
              <option value="line">Line</option>
              <option value="bar">Bar</option>
              <option value="pie">Pie</option>
            </select>
          </label>
          <label className="label compactLabel">
            Required fields
            <input
              value={customTemplateRequiredFields}
              onChange={(event) => setCustomTemplateRequiredFields(event.target.value)}
              placeholder="date, revenue, expenses"
            />
          </label>
        </div>
        <label className="label compactLabel">
          Report descriptor
          <input value={customTemplateDescriptor} onChange={(event) => setCustomTemplateDescriptor(event.target.value)} />
        </label>
        <label className="label compactLabel">
          Chart label
          <input value={customTemplateChartLabel} onChange={(event) => setCustomTemplateChartLabel(event.target.value)} />
        </label>
        <button onClick={handleCreateCustomTemplate}>Create custom template</button>
        {customTemplateMessage && <p className="alert alertSuccess">{customTemplateMessage}</p>}
      </section>

      <section className="surface sectionCard">
        <h2>Enterprise governance</h2>
        <p className="mutedText">
          Organization: <strong>{enterpriseContextRole.organizationName || "-"}</strong> | Role:{" "}
          <strong>{enterpriseContextRole.role}</strong>
        </p>
        <div className="inlineInputs">
          <label className="label compactLabel checkboxLabel">
            <input
              type="checkbox"
              checked={Boolean(policyDraft.ssoRequired)}
              onChange={(event) => setPolicyDraft((prev) => ({ ...prev, ssoRequired: event.target.checked }))}
            />
            Require SSO
          </label>
          <label className="label compactLabel checkboxLabel">
            <input
              type="checkbox"
              checked={Boolean(policyDraft.mfaRequired)}
              onChange={(event) => setPolicyDraft((prev) => ({ ...prev, mfaRequired: event.target.checked }))}
            />
            Require MFA
          </label>
        </div>
        <label className="label compactLabel">
          Retention days
          <input
            value={String(policyDraft.retentionDays || 90)}
            onChange={(event) => setPolicyDraft((prev) => ({ ...prev, retentionDays: event.target.value }))}
          />
        </label>
        <button disabled={!isAdminOrOwner} onClick={handleUpdatePolicy}>
          Update policy
        </button>

        <div className="inlineInputs">
          <label className="label compactLabel">
            Member email
            <input value={newMemberEmail} onChange={(event) => setNewMemberEmail(event.target.value)} />
          </label>
          <label className="label compactLabel">
            Role
            <select value={newMemberRole} onChange={(event) => setNewMemberRole(event.target.value)}>
              <option value="viewer">Viewer</option>
              <option value="editor">Editor</option>
              <option value="admin">Admin</option>
            </select>
          </label>
        </div>
        <button disabled={!isAdminOrOwner} onClick={handleAddMember}>
          Add or update member
        </button>
        {enterpriseMessage && <p className="alert alertSuccess">{enterpriseMessage}</p>}

        {!!enterpriseMembers.length && (
          <div className="historyGrid">
            {enterpriseMembers.map((member) => (
              <article key={member.id} className="historyCard">
                <div>
                  <h3>{member.email}</h3>
                  <p className="mutedText smallText">Role: {member.role}</p>
                </div>
              </article>
            ))}
          </div>
        )}

        {!!enterpriseAudit.length && (
          <div className="historyGrid">
            {enterpriseAudit.slice(0, 10).map((log) => (
              <article key={log.id} className="historyCard">
                <div>
                  <h3>{log.action}</h3>
                  <p className="mutedText smallText">
                    {log.email || "system"} | {new Date(log.createdAt).toLocaleString()}
                  </p>
                  <p className="mutedText smallText">{log.details}</p>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
