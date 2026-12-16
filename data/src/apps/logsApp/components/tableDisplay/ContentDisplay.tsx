import type { FunctionComponent, PropsWithChildren } from "react";
import { useCallback } from "react";
import styled from "styled-components";
import { useTableDisplayDispatchContext } from "./hooks/useTableDisplayDispatchContext";
import { setCurrentPath } from "./actionCreators/setCurrentPath";
import { useTableDisplayStateContext } from "./hooks/useTableDisplayStateContext";
import { TableDisplayActionTypes } from "./enums/TableDisplayActionTypes";
import { TableDisplayRenderTypes } from "./enums/TableDisplayRenderTypes";

interface IContentDisplayProps {
  content: unknown;
  title?: string;
  path?: string[];
  allowHTML?: boolean;
}

const ContentDisplayContainer = styled.span`
  white-space: pre-wrap;

  &[data-type="number"] {
    color: var(--value-number);
  }

  &[data-type="keyword"] {
    color: var(--value-keyword);
  }

  .html-container {
    display: inline-block;
  }

  /* Values are buttons that show their path, styled as plain text. */
  button.value {
    padding: 0;
    border: 0;
    border-radius: 3px;
    background: none;
    color: inherit;
    font: inherit;
    text-align: left;
    white-space: inherit;
    cursor: pointer;
  }

  button.value[aria-pressed="true"] {
    background: var(--accent-tint);
    box-shadow: 0 0 0 2px var(--accent-tint);
    color: var(--accent);
  }

  button.render-switch {
    margin-left: 8px;
    padding: 0;
    border: 0;
    background: none;
    color: var(--accent);
    font: 12px var(--font-ui);
    text-decoration: underline;
    cursor: pointer;
    opacity: 0;
  }

  &:hover button.render-switch,
  &:focus-within button.render-switch {
    opacity: 1;
  }
`;

function valueType(content: unknown) {
  if (typeof content === "number" || typeof content === "bigint") {
    return "number";
  }
  if (typeof content === "boolean" || content === null) {
    return "keyword";
  }
  return undefined;
}

export const ContentDisplay: FunctionComponent<
  PropsWithChildren<IContentDisplayProps>
> = ({ content, title, path = [], allowHTML = true }) => {
  const dispatch = useTableDisplayDispatchContext();
  const state = useTableDisplayStateContext();
  const onClick = useCallback(() => dispatch(setCurrentPath(path)), [path]);

  const pathStr = path.join(",");
  const useHTMLRender =
    state.specialHandledPaths.has(pathStr) &&
    state.specialHandledPaths.get(pathStr) === TableDisplayRenderTypes.HTML;
  const switchRendering = useCallback(
    () =>
      dispatch({
        type: TableDisplayActionTypes.SetRenderType,
        data: {
          type: useHTMLRender
            ? TableDisplayRenderTypes.String
            : TableDisplayRenderTypes.HTML,
          path,
        },
      }),
    [path, state.specialHandledPaths],
  );
  const switchButton = !allowHTML ? null : (
    <button
      type="button"
      className="render-switch"
      onClick={(e) => {
        e.stopPropagation();
        switchRendering();
      }}
    >
      Render as {useHTMLRender ? "string" : "HTML"}
    </button>
  );

  // Keys are plain text; clicking one is a mouse shortcut for its value.
  if (!allowHTML) {
    return (
      <ContentDisplayContainer onClick={onClick}>
        {String(content)}
      </ContentDisplayContainer>
    );
  }

  const selected = path.length > 0 && state.currentPath.join(",") === pathStr;

  return (
    <ContentDisplayContainer onClick={onClick} data-type={valueType(content)}>
      {!useHTMLRender ? (
        <button
          type="button"
          className="value"
          title={title}
          aria-pressed={selected}
        >
          {String(content)}
        </button>
      ) : (
        <div
          className={"html-container"}
          dangerouslySetInnerHTML={{ __html: content as string }}
        />
      )}
      {switchButton}
    </ContentDisplayContainer>
  );
};
