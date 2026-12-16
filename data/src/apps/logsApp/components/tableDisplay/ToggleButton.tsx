import type { FunctionComponent, PropsWithChildren } from "react";
import { useCallback } from "react";
import { useTableDisplayDispatchContext } from "./hooks/useTableDisplayDispatchContext";
import { showSubTree } from "./actionCreators/showSubTree";
import { collapseSubTree } from "./actionCreators/collapseSubTree";
import styled from "styled-components";
import { chevronIcon } from "../common/icons/chevronIcon";
import { formatPath } from "./helpers/formatPath";

export interface IToggleButtonProps {
  path: string[];
  action: (path: string[]) => void;
  buttonType: ToggleButtonType;
}

export enum ToggleButtonType {
  Minimize,
  Maximize,
}

const SmallToggle = styled.button`
  display: inline-grid;
  place-items: center;
  width: 18px;
  height: 18px;
  padding: 0;
  border: 0;
  border-radius: 4px;
  background: transparent;
  color: var(--muted);
  cursor: pointer;
  vertical-align: top;

  &:hover {
    background: var(--accent-tint);
    color: var(--accent);
  }

  svg {
    width: 14px;
    height: 14px;
    transition: transform 120ms ease-out;
    transform-origin: 50% 50%;
  }

  &[aria-expanded="true"] svg {
    transform: rotate(90deg);
  }
`;

export const ToggleButton: FunctionComponent<
  PropsWithChildren<IToggleButtonProps>
> = ({ path, action, buttonType }) => {
  const onClick = useCallback(() => action(path), [action, path]);

  const expand = buttonType === ToggleButtonType.Maximize;
  const name = path.length > 0 ? formatPath(path) : "value";

  return (
    <SmallToggle
      type="button"
      onClick={onClick}
      aria-expanded={!expand}
      aria-label={`${expand ? "Expand" : "Collapse"} ${name}`}
      title={expand ? "Expand" : "Collapse"}
    >
      {chevronIcon}
    </SmallToggle>
  );
};

export interface IConnectedToggleButtonProps extends Omit<
  IToggleButtonProps,
  "action"
> {}

export const ConnectedToggleButton: FunctionComponent<
  PropsWithChildren<IConnectedToggleButtonProps>
> = ({ buttonType, path }) => {
  const dispatch = useTableDisplayDispatchContext();
  const action = useCallback(() => {
    if (buttonType === ToggleButtonType.Minimize) {
      dispatch(collapseSubTree(path));
    } else {
      dispatch(showSubTree(path));
    }
  }, [path, buttonType]);

  return <ToggleButton path={path} action={action} buttonType={buttonType} />;
};
