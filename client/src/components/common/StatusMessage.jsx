import "./common.scss";
// Shared loading, empty and error messages so every list looks and reads the same.
const StatusMessage = ({ children, tone = "info", action, onAction }) => (
  <div className={`status-message status-${tone}`} role={tone === "error" ? "alert" : "status"}>
    <span>{children}</span>
    {action && (
      <button type="button" className="status-action" onClick={onAction}>
        {action}
      </button>
    )}
  </div>
);

export default StatusMessage;
