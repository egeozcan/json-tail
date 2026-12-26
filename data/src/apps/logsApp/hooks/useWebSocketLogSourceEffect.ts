import { useEffect } from "react";
import type { Dispatch } from "react";
import { createLog } from "../actionCreators/createLog";
import type { AppAction } from "../interfaces/IAppAction";
import { LogStatus } from "../components/log/enums/LogStatus";
import { AppActionTypes } from "../enums/AppActionTypes";
import { webSocketUrl } from "../../lib/webSocketUrl";
import { parseLog } from "../../lib/logFormats/parseLog";

interface ServerMessage {
  id: number;
  data: string;
  path?: string;
  date?: string;
}

export default function useWebSocketLogSourceEffect(
  logWebSocketSourceUrl: string,
  dispatch: Dispatch<AppAction>,
) {
  useEffect(() => {
    const conn = new WebSocket(logWebSocketSourceUrl);

    conn.onmessage = (evt: MessageEvent<string>) => {
      const lines = evt.data
        .split("\n")
        .map((x) => x.trim())
        .filter((x) => x.length);

      for (const line of lines) {
        let message: ServerMessage;
        try {
          message = JSON.parse(line);
        } catch (e) {
          console.error("unreadable message from server", e);
          continue;
        }

        if (typeof message?.data !== "string") continue;
        const { data, format } = parseLog(message.data);
        dispatch(
          createLog(
            data,
            LogStatus.Minimized,
            message.id,
            message.date ? new Date(message.date) : null,
            { text: message.data, format },
          ),
        );
      }
    };

    return () => conn.close();
  }, [dispatch, logWebSocketSourceUrl]);

  useEffect(() => {
    const conn = new WebSocket(webSocketUrl("/state"));

    conn.onmessage = (evt: MessageEvent<string>) => {
      const files = JSON.parse(evt.data) as string[] | null;
      dispatch({
        type: AppActionTypes.SetFiles,
        data: { files: (files ?? []).map((path) => ({ path })) },
      });
    };

    return () => conn.close();
  }, [dispatch]);
}
