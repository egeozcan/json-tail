import { produce } from "immer";
import { logsAppReducer } from "./logsAppReducer";
import { initialState } from "../LogsAppProvider";
import type { IAppState } from "../interfaces/IAppState";
import type { AppAction } from "../interfaces/IAppAction";
import { AppActionTypes } from "../enums/AppActionTypes";
import { LogStatus } from "../components/log/enums/LogStatus";
import { createLog } from "../actionCreators/createLog";
import { toggleLog } from "../actionCreators/toggleLog";
import { changeLevel } from "../actionCreators/changeLevel";
import { resetLogs } from "../actionCreators/resetLogs";

const reduce = (state: IAppState, ...actions: AppAction[]) =>
  actions.reduce(
    (s, action) => produce(s, (draft) => logsAppReducer(draft, action)),
    state,
  );

const time = new Date("2026-01-02T03:04:05Z");
const withLogs = reduce(
  initialState,
  createLog({ a: 1 }, LogStatus.Minimized, 1, time),
  createLog({ b: 2 }, LogStatus.Minimized, 2, time),
  createLog({ c: 3 }, LogStatus.Minimized, 3, time),
);

const remove = (logId: number): AppAction => ({
  type: AppActionTypes.Remove,
  data: { logId },
});

describe("logsAppReducer", () => {
  it("adds logs in arrival order", () => {
    expect(withLogs.logs.map((l) => l.id)).toEqual([1, 2, 3]);
    expect(withLogs.logs[0]).toEqual({
      id: 1,
      data: { a: 1 },
      status: LogStatus.Minimized,
      time,
    });
  });

  it("toggles a log between shown and minimized", () => {
    const shown = reduce(withLogs, toggleLog(2, LogStatus.Minimized));
    expect(shown.logs[1].status).toBe(LogStatus.Shown);

    const hidden = reduce(shown, toggleLog(2, LogStatus.Shown));
    expect(hidden.logs[1].status).toBe(LogStatus.Minimized);
  });

  it("ignores status changes for unknown logs", () => {
    expect(reduce(withLogs, toggleLog(99, LogStatus.Minimized))).toEqual(
      withLogs,
    );
  });

  it("removes a log by id", () => {
    expect(reduce(withLogs, remove(2)).logs.map((l) => l.id)).toEqual([1, 3]);
  });

  it("does nothing when removing an unknown log", () => {
    expect(reduce(withLogs, remove(99)).logs.map((l) => l.id)).toEqual([
      1, 2, 3,
    ]);
  });

  it("accepts a valid JSONPath and clears an invalid one", () => {
    const setPath = (path?: string): AppAction => ({
      type: AppActionTypes.SetJsonPath,
      data: { path },
    });

    const valid = reduce(withLogs, setPath("$.a"));
    expect(valid.pathSelector).toBe("$.a");
    expect(reduce(valid, setPath("not a path")).pathSelector).toBeUndefined();
    expect(reduce(valid, setPath("")).pathSelector).toBeUndefined();
  });

  it("changes the max level", () => {
    expect(reduce(withLogs, changeLevel(3)).maxLevel).toBe(3);
  });

  it("replaces the tailed files", () => {
    const files = [{ path: "/var/log/app.log" }];
    const state = reduce(withLogs, {
      type: AppActionTypes.SetFiles,
      data: { files },
    });
    expect(state.files).toEqual(files);
  });

  it("clears logs and settings on reset but keeps the tailed files", () => {
    const files = [{ path: "/var/log/app.log" }];
    const busy = reduce(
      withLogs,
      { type: AppActionTypes.SetFiles, data: { files } },
      changeLevel(2),
      { type: AppActionTypes.SetJsonPath, data: { path: "$.a" } },
    );

    const state = reduce(busy, resetLogs());
    expect(state.logs).toEqual([]);
    expect(state.maxLevel).toBe(initialState.maxLevel);
    expect(state.pathSelector).toBe(initialState.pathSelector);
    expect(state.files).toEqual(files);
  });
});
