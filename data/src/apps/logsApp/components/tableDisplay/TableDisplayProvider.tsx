import type { FunctionComponent, PropsWithChildren } from "react";
import { useImmerReducer } from "use-immer";
import { tableDisplayReducer } from "./reducers/tableDisplayReducer";
import { TableDisplayActionTypes } from "./enums/TableDisplayActionTypes";
import { TableDisplayDispatchContext } from "./hooks/useTableDisplayDispatchContext";
import { TableDisplayStateContext } from "./hooks/useTableDisplayStateContext";
import type { ITableDisplayState } from "./interfaces/ITableDisplayState";
import { TableDisplayRenderTypes } from "./enums/TableDisplayRenderTypes";
import { enableMapSet } from "immer";

// The state below holds a Map, which Immer only supports with this plugin.
enableMapSet();

export interface ITableDisplayProviderProps {
  maxLevel: number;
}

const initialState: ITableDisplayState = {
  hiddenPaths: [],
  shownPaths: [],
  maxLevel: 0,
  currentPath: [],
  specialHandledPaths: new Map<string, TableDisplayRenderTypes>(),
};

/**
 * Provides the required contexts to the InnerTableDisplay
 * @see InnerTableDisplay
 */
export const TableDisplayProvider: FunctionComponent<
  PropsWithChildren<ITableDisplayProviderProps>
> = ({ children, maxLevel }) => {
  const [state, dispatch] = useImmerReducer(tableDisplayReducer, initialState);

  if (state.maxLevel !== maxLevel) {
    dispatch({
      type: TableDisplayActionTypes.SetMaxLevel,
      data: {
        level: maxLevel,
      },
    });
  }

  return (
    <TableDisplayDispatchContext.Provider value={dispatch}>
      <TableDisplayStateContext.Provider value={state}>
        {children}
      </TableDisplayStateContext.Provider>
    </TableDisplayDispatchContext.Provider>
  );
};
