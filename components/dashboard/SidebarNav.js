export default function SidebarNav({
  workspaceViews,
  activeWorkspaceView,
  onChangeView,
  workerStatus,
  enterpriseRole,
  onSignOut,
}) {
  return (
    <aside className="crmSidebar">
      <div className="crmBrand">
        <p className="kicker">GridPilot CRM</p>
        <h2>Operations Hub</h2>
        <p>Pipeline, delivery, governance, and reporting in one workspace.</p>
      </div>
      <nav className="crmNav">
        {workspaceViews.map((view) => (
          <button
            key={view.id}
            type="button"
            className={`crmNavButton ${activeWorkspaceView === view.id ? "active" : ""}`}
            onClick={() => onChangeView(view.id)}
          >
            {view.label}
          </button>
        ))}
      </nav>
      <div className="crmSideStats">
        <span>Worker: {workerStatus.heartbeat?.status || "unknown"}</span>
        <span>Queued jobs: {workerStatus.pendingJobs || 0}</span>
        <span>Org role: {enterpriseRole}</span>
      </div>
      <button className="secondaryButton crmSideButton" onClick={onSignOut}>
        Sign out
      </button>
    </aside>
  );
}

