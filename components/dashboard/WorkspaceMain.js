import AdminView from "./views/AdminView";
import OpsView from "./views/OpsView";
import ReportsView from "./views/ReportsView";
import StudioView from "./views/StudioView";

export default function WorkspaceMain(props) {
  const { activeWorkspaceView } = props;

  return (
    <div className="workspaceMain">
      {activeWorkspaceView === "studio" && <StudioView {...props} />}
      {activeWorkspaceView === "reports" && <ReportsView {...props} />}
      {activeWorkspaceView === "ops" && <OpsView {...props} />}
      {activeWorkspaceView === "admin" && <AdminView {...props} />}
    </div>
  );
}
