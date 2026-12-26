import type { FunctionComponent, PropsWithChildren } from "react";
import { useId, useMemo, useRef, useState } from "react";
import styled from "styled-components";
import { LogStatus } from "./enums/LogStatus";
import type { ILog } from "../../interfaces/ILog";
import { TextCopyButton } from "../common/buttons/TextCopyButton";
import { queryNodes } from "../../../lib/jsonPath/jsonPath";
import { TableDisplay } from "../tableDisplay/TableDisplay";
import { DownloadButton } from "../common/buttons/DownloadButton";
import { ButtonWrapper } from "../common/buttons/ButtonWrapper";
import { chevronIcon } from "../common/icons/chevronIcon";
import { DeleteButton } from "../common/buttons/DeleteButton";
import { formatClock, severityOf } from "../../../lib/logMeta";
import { ScrollArea } from "./ScrollArea";
import { announce } from "../../../lib/announce/announce";
import { stringifyJson } from "../../../lib/json/losslessJson";
import { parseLog, type FormatChoice } from "../../../lib/logFormats/parseLog";
import { LogFormatControl } from "./LogFormatControl";

export interface ILogProps {
  log: ILog;
  toggleState?: () => void;
  setDeleted?: () => void;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  titleSelector?: (log: any) => string;
  pathSelector?: string;
  maxLevel?: number;
}

function getNodes(data: unknown, pathSelector: string) {
  try {
    return queryNodes(data, pathSelector);
  } catch (e) {
    console.error(e);
    return data;
  }
}

const SeverityEdge = styled.span`
  align-self: stretch;
  background: transparent;

  &[data-severity="error"] {
    background: var(--level-error);
  }
  &[data-severity="warn"] {
    background: var(--level-warn);
  }
  &[data-severity="info"] {
    background: var(--level-info);
  }
  &[data-severity="debug"] {
    background: var(--level-debug);
  }
`;

const Clock = styled.time`
  padding: 7px 0;
  color: var(--muted);
  font: 12px/18px var(--font-data);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
`;

const Toggle = styled(ButtonWrapper)`
  margin-top: 2px;

  svg {
    transition: transform 120ms ease-out;
    transform-origin: 50% 50%;
  }

  &[aria-expanded="true"] svg {
    transform: rotate(90deg);
  }
`;

const Summary = styled.div`
  display: flex;
  gap: 12px;
  padding: 7px 0;
  font: 13px/18px var(--font-data);
  cursor: pointer;
  user-select: none;

  .logSummary {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &.removing {
    cursor: default;
    color: var(--muted);
    font-family: var(--font-ui);
  }
`;

const FormatLabel = styled.span`
  flex: 0 0 54px;
  align-self: center;
  text-align: center;
  font: 500 11px/18px var(--font-data);
  color: var(--muted);
  background: var(--surface-sunk);
  border-radius: 4px;

  &[data-manual="true"] {
    color: var(--accent);
    background: var(--accent-tint);
  }
`;

const OriginalText = styled.pre`
  margin: 0;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  font: 13px/18px var(--font-data);
`;

const Detail = styled(ScrollArea)`
  padding: 6px 0 12px;
  min-width: 0;
  overflow-x: auto;
`;

const Actions = styled.div`
  display: flex;
  gap: 2px;
  padding-top: 2px;
`;

const Row = styled.article`
  display: grid;
  grid-template-columns: 3px 92px 28px minmax(0, 1fr) auto;
  grid-template-areas: "edge clock toggle body actions";
  align-items: start;
  column-gap: 8px;
  padding-right: 8px;
  background: var(--surface);
  border-bottom: 1px solid var(--rule);

  &.expanded {
    background: var(--surface);
    box-shadow: inset 0 1px 0 var(--rule-strong);
  }

  &.removing {
    opacity: 0.5;
  }

  ${SeverityEdge} {
    grid-area: edge;
  }
  ${Clock} {
    grid-area: clock;
  }
  ${Toggle}, .toggle-slot {
    grid-area: toggle;
  }
  ${Summary}, ${Detail} {
    grid-area: body;
  }
  ${Actions} {
    grid-area: actions;
  }

  /* On narrow screens and at high zoom the log text gets its own line. */
  @media (max-width: 560px) {
    grid-template-columns: 3px auto 28px minmax(0, 1fr) auto;
    column-gap: 4px;
    padding-right: 4px;
    grid-template-areas:
      "edge clock toggle format actions"
      "edge body body body body";

    ${Summary}:not(.removing) {
      display: contents;
    }

    ${FormatLabel} {
      grid-area: format;
      width: min(54px, 100%);
    }

    .logSummary {
      grid-area: body;
      padding: 0 4px 7px;
      white-space: normal;
      overflow-wrap: anywhere;
      display: -webkit-box;
      -webkit-line-clamp: 3;
      -webkit-box-orient: vertical;
    }

    ${Summary}, ${Detail} {
      padding-left: 4px;
    }
  }
`;

export const Log: FunctionComponent<PropsWithChildren<ILogProps>> = ({
  log,
  toggleState,
  setDeleted,
  titleSelector = (log) => String(log?.id),
  pathSelector,
  maxLevel = 0,
}) => {
  const logIsShown = log.status === LogStatus.Shown;
  const isUnloading = log.status === LogStatus.Unloading;
  const [choice, setChoice] = useState<FormatChoice>("Auto");
  const { source } = log;
  const override = useMemo(
    () =>
      source && choice !== "Auto" ? parseLog(source.text, choice) : undefined,
    [source, choice],
  );
  const id = useId();
  const rowRef = useRef<HTMLElement>(null);

  /** Before the row goes away, put focus where the keyboard user can go on. */
  const moveFocusFromRow = () => {
    const row = rowRef.current;
    if (!row?.contains(document.activeElement)) {
      return;
    }
    const neighbour = row.nextElementSibling ?? row.previousElementSibling;
    const target =
      neighbour?.querySelector<HTMLElement>("button") ??
      row.closest<HTMLElement>("[tabindex='-1']");
    target?.focus();
  };

  // Appending a log shouldn't re-run filters or serialize every earlier log.
  return useMemo(() => {
    const format = override?.format ?? source?.format;
    const value = override ? override.data : log.data;
    const original = format === "Text" ? source?.text : undefined;
    const data =
      pathSelector && original === undefined
        ? getNodes(value, pathSelector)
        : value;
    const severity = severityOf(value);
    const body = isUnloading ? (
      <Summary className="removing">Removing...</Summary>
    ) : logIsShown ? (
      <Detail label={`Details of the log at ${formatClock(log.time)}`}>
        {source && (
          <LogFormatControl
            detected={source.format}
            choice={choice}
            failed={!!override && format !== choice}
            onChange={setChoice}
          />
        )}
        {original !== undefined ? (
          <OriginalText>
            {original.trim() ? original : JSON.stringify(original)}
          </OriginalText>
        ) : (
          <TableDisplay
            key={`${choice}:${pathSelector ?? ""}`}
            path={[]}
            maxLevel={maxLevel}
            displayObject={data}
          />
        )}
      </Detail>
    ) : (
      <Summary id={`${id}-summary`} onClick={toggleState}>
        {format && (
          <FormatLabel
            data-manual={!!override}
            title={
              override
                ? `Selected format: ${choice}`
                : "Expand to change format"
            }
          >
            {format}
            {override ? "*" : ""}
          </FormatLabel>
        )}
        <span className="logSummary">
          {original?.trim() ? original : titleSelector(data)}
        </span>
      </Summary>
    );

    const classes = ["logContainer"];
    if (logIsShown) classes.push("expanded");
    if (isUnloading) classes.push("removing");

    return (
      <Row
        ref={rowRef}
        className={classes.join(" ")}
        key={log.id}
        aria-labelledby={`${id}-time ${id}-severity`}
      >
        <SeverityEdge data-severity={severity} aria-hidden="true" />
        <Clock
          id={`${id}-time`}
          dateTime={log.time.toISOString()}
          title={log.time.toISOString()}
        >
          {formatClock(log.time)}
        </Clock>
        <span id={`${id}-severity`} className="visually-hidden">
          {severity ? `${severity} log` : "log"}
        </span>
        {toggleState && !isUnloading ? (
          <Toggle
            onClick={toggleState}
            label={logIsShown ? "Collapse log" : "Expand log"}
            aria-expanded={logIsShown}
            aria-describedby={logIsShown ? undefined : `${id}-summary`}
          >
            {chevronIcon}
          </Toggle>
        ) : (
          <span className="toggle-slot" />
        )}
        {body}
        <Actions className="actions">
          {isUnloading ? null : (
            <>
              <TextCopyButton
                getCopyString={() => source?.text ?? stringifyJson(log.data)}
                onCopied={() => announce("Log copied")}
              />
              <DownloadButton href={`/download?logId=${log.id}`} />
            </>
          )}
          <DeleteButton
            onClick={() => {
              if (!isUnloading) {
                moveFocusFromRow();
                announce("Log deleted");
                setDeleted?.();
              }
            }}
          />
        </Actions>
      </Row>
    );
  }, [log, titleSelector, maxLevel, pathSelector, choice, override]);
};
