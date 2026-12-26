import type { FunctionComponent, PropsWithChildren } from "react";
import styled from "styled-components";
import { Log } from "./Log";
import { useLogsAppStateContext } from "../../hooks/useLogsAppStateContext";
import { useLogsAppDispatchContext } from "../../hooks/useLogsAppDispatchContext";
import type { ILog } from "../../interfaces/ILog";
import { LogStatus } from "./enums/LogStatus";
import { toggleLog } from "../../actionCreators/toggleLog";
import { isValidJsonPath } from "../../../lib/jsonPath/jsonPath";
import { removeLog } from "../../actionCreators/removeLog";

const Stream = styled.main`
  margin: 16px;
  border: 1px solid var(--rule);
  border-radius: var(--radius);
  background: var(--surface);
  overflow: hidden;

  &:focus {
    outline: none;
  }

  & > .logContainer:last-child {
    border-bottom: 0;
  }
`;

const Empty = styled.p`
  margin: 0;
  padding: 40px 24px;
  max-width: 62ch;
  color: var(--muted);

  strong {
    color: var(--ink);
    font-weight: 600;
  }
`;

export interface ILogListProps {
  logs: ILog[];
  toggleState: (id: number, status: LogStatus) => void;
  setDeleted: (id: number) => void;
  titleSelector: (log: ILog) => string;
  pathSelector?: string;
  maxLevel: number;
}

export const LogList: FunctionComponent<PropsWithChildren<ILogListProps>> = ({
  logs,
  toggleState,
  setDeleted,
  titleSelector,
  pathSelector,
  maxLevel,
}) => (
  <Stream
    id="logs"
    className={"LogsContainer"}
    tabIndex={-1}
    aria-label={`Logs, ${logs.length} ${logs.length === 1 ? "line" : "lines"}`}
  >
    {logs.length === 0 ? (
      <Empty>
        <strong>No log lines yet.</strong> Tail a file or paste a log above.
        Each line can be JSON, JSON5, YAML, TOML, logfmt or plain text. Expand a
        log to change its format.
      </Empty>
    ) : null}
    {logs.map((log) => (
      <Log
        maxLevel={maxLevel}
        key={log.id}
        titleSelector={titleSelector}
        toggleState={() => toggleState(log.id, log.status)}
        setDeleted={() => setDeleted(log.id)}
        log={log}
        pathSelector={pathSelector}
      />
    ))}
  </Stream>
);

export const ConnectedLogList: FunctionComponent = () => {
  const appState = useLogsAppStateContext();
  const dispatch = useLogsAppDispatchContext();
  const toggleState = (id: number, status: LogStatus) =>
    dispatch(toggleLog(id, status));
  const setDeleted = (id: number) => removeLog(id, dispatch, appState.host);

  let pathSelector: string | undefined;

  if (appState.pathSelector) {
    if (isValidJsonPath(appState.pathSelector)) {
      pathSelector = appState.pathSelector;
    } else {
      console.warn("invalid path: " + appState.pathSelector);
    }
  }

  return (
    <LogList
      titleSelector={appState.titleSelector}
      logs={appState.logs}
      toggleState={toggleState}
      setDeleted={setDeleted}
      pathSelector={pathSelector}
      maxLevel={appState.maxLevel}
    />
  );
};
