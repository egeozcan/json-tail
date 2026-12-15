import { createRoot } from "react-dom/client";
import { LogsApp } from "./apps/logsApp/LogsApp";
import { webSocketUrl } from "./apps/lib/webSocketUrl";

const container = document.getElementById("logApp");
if (container) {
  const root = createRoot(container);
  root.render(<LogsApp logWebSocketSourceUrl={webSocketUrl("/tail")} />);
}
