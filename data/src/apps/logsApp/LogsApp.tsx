import { ConnectedLogList } from "./components/log/LogList";
import { LogsAppProvider } from "./LogsAppProvider";
import type { FunctionComponent } from "react";
import { Controls } from "./components/controls/Controls";
import { GlobalStyle } from "./theme/GlobalStyle";

export interface ILogsAppProps {
  logWebSocketSourceUrl: string;
}

export const LogsApp: FunctionComponent<ILogsAppProps> = ({
  logWebSocketSourceUrl,
}) => (
  <LogsAppProvider logWebSocketSourceUrl={logWebSocketSourceUrl}>
    <GlobalStyle />
    <Controls />
    <ConnectedLogList />
  </LogsAppProvider>
);
