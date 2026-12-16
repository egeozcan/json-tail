import type { FunctionComponent, PropsWithChildren } from "react";
import { useMemo } from "react";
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
import { formatClock, severityOf } from "./logMeta";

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
    return queryNodes(data || {}, pathSelector);
  } catch (e) {
    console.error(e);
    return data;
  }
}

const Row = styled.article`
  display: grid;
  grid-template-columns: 3px 92px 28px minmax(0, 1fr) auto;
  align-items: start;
  column-gap: 8px;
  padding-right: 8px;
  background: var(--surface);
  border-bottom: 1px solid var(--rule);

  &:hover,
  &:focus-within,
  &.expanded {
    .actions {
      opacity: 1;
    }
  }

  &.expanded {
    background: var(--surface);
    box-shadow: inset 0 1px 0 var(--rule-strong);
  }

  &.removing {
    opacity: 0.5;
  }
`;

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
  padding: 7px 0;
  font: 13px/18px var(--font-data);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  cursor: pointer;
  user-select: none;

  &.removing {
    cursor: default;
    color: var(--muted);
    font-family: var(--font-ui);
  }
`;

const Detail = styled.div`
  padding: 6px 0 12px;
  min-width: 0;
  overflow-x: auto;
`;

const Actions = styled.div`
  display: flex;
  gap: 2px;
  padding-top: 2px;
  opacity: 0.35;
  transition: opacity 120ms ease-out;

  @media (hover: none) {
    opacity: 1;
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
  const data = pathSelector ? getNodes(log.data || {}, pathSelector) : log.data;
  const severity = severityOf(log.data);

  const body = isUnloading ? (
    <Summary className="removing">Removing...</Summary>
  ) : logIsShown ? (
    <Detail>
      <TableDisplay path={[]} maxLevel={maxLevel} displayObject={data} />
    </Detail>
  ) : (
    <Summary className="logSummary" onClick={toggleState}>
      {titleSelector(data)}
    </Summary>
  );

  return useMemo(() => {
    const classes = ["logContainer"];
    if (logIsShown) classes.push("expanded");
    if (isUnloading) classes.push("removing");

    return (
      <Row className={classes.join(" ")} key={log.id}>
        <SeverityEdge data-severity={severity} />
        <Clock dateTime={log.time.toISOString()} title={log.time.toISOString()}>
          {formatClock(log.time)}
        </Clock>
        {toggleState && !isUnloading ? (
          <Toggle
            onClick={toggleState}
            label={logIsShown ? "Collapse log" : "Expand log"}
            aria-expanded={logIsShown}
          >
            {chevronIcon}
          </Toggle>
        ) : (
          <span />
        )}
        {body}
        <Actions className="actions">
          {isUnloading ? null : (
            <>
              <TextCopyButton getCopyString={() => JSON.stringify(log.data)} />
              <DownloadButton getUrl={() => `/download?logId=${log.id}`} />
            </>
          )}
          <DeleteButton
            onClick={() => {
              if (!isUnloading) {
                setDeleted?.();
              }
            }}
          />
        </Actions>
      </Row>
    );
  }, [log, titleSelector, maxLevel, pathSelector]);
};
