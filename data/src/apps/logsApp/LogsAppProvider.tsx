import type { FunctionComponent, PropsWithChildren, ReactNode } from "react";
import { useImmerReducer } from "use-immer";
import { stringifyJson } from "../lib/json/losslessJson";
import { logsAppReducer } from "./reducers/logsAppReducer";
import type { IAppState } from "./interfaces/IAppState";
import useWebSocketLogSourceEffect from "./hooks/useWebSocketLogSourceEffect";
import { LogsAppDispatchContext } from "./hooks/useLogsAppDispatchContext";
import { LogsAppStateContext } from "./hooks/useLogsAppStateContext";

export const initialState: IAppState = {
  logs: [],
  displayedLogs: [],
  titleSelector: (log: unknown) => stringifyJson(log),
  pathSelector: "",
  maxLevel: 5,
  host: "/",
  files: [],
  page: 0,
  itemsPerPage: 20,
};

export interface ILogsAppProviderProps {
  logWebSocketSourceUrl: string;
  children: ReactNode;
}

export const LogsAppProvider: FunctionComponent<
  PropsWithChildren<ILogsAppProviderProps>
> = ({ children, logWebSocketSourceUrl }) => {
  const [state, dispatch] = useImmerReducer(logsAppReducer, initialState);

  useWebSocketLogSourceEffect(logWebSocketSourceUrl, dispatch);

  return (
    <LogsAppDispatchContext.Provider value={dispatch}>
      <LogsAppStateContext.Provider value={state}>
        {children}
      </LogsAppStateContext.Provider>
    </LogsAppDispatchContext.Provider>
  );
};
