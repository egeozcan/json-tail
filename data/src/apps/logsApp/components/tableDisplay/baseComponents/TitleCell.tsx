import { ICellProps } from "./ICellProps";
import { StyledTh } from "./styledComponents/StyledTh";
import type { FunctionComponent, PropsWithChildren } from "react";

export const TitleCell: FunctionComponent<PropsWithChildren<ICellProps>> = (
  props,
) => (
  <StyledTh
    scope={props.scope}
    colSpan={props.colspan || 1}
    className={props.cssClass}
  >
    {props.children}
  </StyledTh>
);
