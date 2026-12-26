import { isObjectWithGivenKeys } from "./helpers/isObjectWithGivenKeys";
import type { ITableDisplayTreeProps } from "./InnerTableDisplay";
import { InnerTableDisplay } from "./InnerTableDisplay";
import type { FunctionComponent, PropsWithChildren } from "react";
import { useMemo } from "react";
import { BaseTable } from "./baseComponents/BaseTable";
import { BaseRow, HeaderType } from "./baseComponents/BaseRow";
import { ContentDisplay } from "./ContentDisplay";
import { addArrayIndexToLastElement } from "./helpers/addArrayIndexToLastElement";

export interface IArrayDisplayProps extends ITableDisplayTreeProps {
  arr: unknown[];
}

export const ArrayDisplay: FunctionComponent<
  PropsWithChildren<IArrayDisplayProps>
> = ({ arr, path = [] }) => {
  return useMemo(() => {
    if (arr.length === 0) return <BaseTable />;

    const firstRow = arr[0];
    const titles = isObjectWithGivenKeys(firstRow)
      ? Object.keys(firstRow as object)
      : [];
    const notSuitableForTableView =
      !titles.length || arr.some((el) => !isObjectWithGivenKeys(el, titles));

    // A list: each element under its index.
    if (notSuitableForTableView) {
      return (
        <BaseTable baseTableCssClasses="listTable">
          {arr.map((el, idx) => {
            const currentPath = addArrayIndexToLastElement(path, idx);

            return (
              <BaseRow
                key={idx}
                headerType={HeaderType.Single}
                cellCssClass="listRow"
              >
                <span className="index">{idx}</span>
                <div className="subTable">
                  <InnerTableDisplay displayObject={el} path={currentPath} />
                </div>
              </BaseRow>
            );
          })}
        </BaseTable>
      );
    }

    // Objects with the same keys: one row per object, one column per key.
    return (
      <BaseTable baseTableCssClasses="recordTable">
        <BaseRow key={"title"} headerType={HeaderType.All}>
          {titles.map((title) => (
            <ContentDisplay allowHTML={false} key={title} content={title} />
          ))}
        </BaseRow>

        {arr.map((el, idx) => {
          const cssClass = idx % 2 === 0 ? "even" : "odd";

          return (
            <BaseRow key={idx} cellCssClass={cssClass}>
              {titles.map((title, i) => {
                const currentPath = addArrayIndexToLastElement(path, idx);
                currentPath.push(title);
                return (
                  <InnerTableDisplay
                    displayObject={(el as Record<string, unknown>)[title]}
                    path={currentPath}
                    key={i}
                  />
                );
              })}
            </BaseRow>
          );
        })}
      </BaseTable>
    );
  }, [arr, path]);
};
