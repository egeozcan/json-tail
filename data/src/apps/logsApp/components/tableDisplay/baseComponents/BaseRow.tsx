import { Children } from "react";
import type { FunctionComponent, PropsWithChildren } from "react";
import { StyledTr } from "./styledComponents/StyledTr";
import { TitleCell } from "./TitleCell";
import { Cell } from "./Cell";

export enum HeaderType {
  None,
  Single,
  All,
}

interface IRowProps {
  headerType?: HeaderType;
  colspan?: number;
  cssClass?: string;
  cellCssClass?: string;
  title?: string;
}

export const BaseRow: FunctionComponent<PropsWithChildren<IRowProps>> = (
  props,
) => {
  return (
    <StyledTr className={props.cssClass}>
      {Children.map(props.children, (child, i) => {
        const isHeader =
          props.headerType === HeaderType.All ||
          (props.headerType === HeaderType.Single && i === 0);

        const MyCell = isHeader ? TitleCell : Cell;

        return (
          <MyCell
            key={i}
            scope={
              !isHeader
                ? undefined
                : props.headerType === HeaderType.All
                  ? "col"
                  : "row"
            }
            cssClass={props.cellCssClass}
            colspan={props.colspan}
          >
            {child}
          </MyCell>
        );
      })}
    </StyledTr>
  );
};
