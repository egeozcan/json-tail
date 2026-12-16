import type { FunctionComponent, PropsWithChildren } from "react";
import styled from "styled-components";
import { useTableDisplayStateContext } from "./hooks/useTableDisplayStateContext";
import { formatPath } from "./helpers/formatPath";

export interface ICurrentPathDisplayProps {
  path: string[];
}

const PathBar = styled.div`
  margin-bottom: 6px;
  padding: 0 10px;
  font: 12px/24px var(--font-data);
  color: var(--accent);
  overflow-wrap: anywhere;

  &:empty::before,
  &.hint {
    color: var(--muted);
    font-family: var(--font-ui);
  }
`;

export const CurrentPathDisplay: FunctionComponent<
  PropsWithChildren<ICurrentPathDisplayProps>
> = ({ path }) =>
  path.length > 0 ? (
    <PathBar aria-live="polite">{formatPath(path)}</PathBar>
  ) : (
    <PathBar className="hint" aria-live="polite">
      Click on a value to show the path
    </PathBar>
  );

export const ConnectedPathDisplay: FunctionComponent = () => {
  const state = useTableDisplayStateContext();
  return <CurrentPathDisplay path={state.currentPath} />;
};
