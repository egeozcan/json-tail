import { LogStatus } from "../components/log/enums/LogStatus";
import type { LogFormat } from "../../lib/logFormats/parseLog";

export interface ILog {
  id: number;
  data: unknown;
  /** Present for streamed records. Stories may supply just the parsed data. */
  source?: { text: string; format: LogFormat };
  path?: string;
  status: LogStatus;
  time: Date;
}
