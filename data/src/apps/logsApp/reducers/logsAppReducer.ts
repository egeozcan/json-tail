import type { Draft } from "immer";
import type { AppAction } from "../interfaces/IAppAction";
import { initialState } from "../LogsAppProvider";
import type { IAppState } from "../interfaces/IAppState";
import { AppActionTypes } from "../enums/AppActionTypes";
import { isValidJsonPath } from "../../lib/jsonPath/jsonPath";
import type { ILog } from "../interfaces/ILog";

export function logsAppReducer(
  draft: Draft<IAppState>,
  action: AppAction,
): IAppState {
  switch (action.type) {
    case AppActionTypes.Reset:
      return { ...initialState, files: [...draft.files] };

    case AppActionTypes.Add:
      const log: ILog = {
        id: action.data.logId,
        data: action.data.logData,
        source: action.data.source,
        status: action.data.status,
        time: action.data.time,
      };
      draft.logs.push(log);
      return draft;

    case AppActionTypes.ChangeStatus:
      const minMsg = draft.logs.find((m) => m.id === action.data.logId);

      if (!minMsg) {
        return draft;
      }

      minMsg.status = action.data.status;
      return draft;

    case AppActionTypes.Remove: {
      const index = draft.logs.findIndex((m) => m.id === action.data.logId);
      if (index !== -1) {
        draft.logs.splice(index, 1);
      }
      return draft;
    }

    case AppActionTypes.SetJsonPath:
      const path = action.data.path;
      draft.pathSelector = path && isValidJsonPath(path) ? path : undefined;
      return draft;

    case AppActionTypes.ChangeMaxLevel:
      draft.maxLevel = action.data.level;
      return draft;

    case AppActionTypes.SetFiles:
      draft.files = action.data.files;
      return draft;

    case AppActionTypes.SetPage:
      return draft;
  }
}
