export default function WorkspaceBanner({
  activeWorkspaceMeta,
  workspaceViews,
  activeWorkspaceView,
  onChangeView,
}) {
  return (
    <section className="surface workspaceBanner">
      <div className="workspaceBannerMain">
        <p className="kicker">Focused Workspace</p>
        <h2>{activeWorkspaceMeta.label}</h2>
        <p>{activeWorkspaceMeta.hint}</p>
      </div>
      <div className="workspaceTabs" role="tablist" aria-label="Workspace areas">
        {workspaceViews.map((view) => (
          <button
            key={view.id}
            type="button"
            role="tab"
            aria-selected={activeWorkspaceView === view.id}
            className={`workspaceTab ${activeWorkspaceView === view.id ? "active" : ""}`}
            onClick={() => onChangeView(view.id)}
          >
            {view.label}
          </button>
        ))}
      </div>
    </section>
  );
}

