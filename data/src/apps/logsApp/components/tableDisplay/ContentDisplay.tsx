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

/** Keys longer than this wrap inside a fixed-width box instead of one line. */
export const LONG_KEY = 40;

const ContentDisplayContainer = styled.span`
  &[data-type="number"] {
    color: var(--value-number);
  }

  &[data-type="keyword"] {
    color: var(--value-keyword);
  }

  &[data-type="empty"] {
    color: var(--muted);
  }

  .html-container {
    display: inline-block;
  }

  /* Values are buttons that show their path, styled as plain text. */
  button.value {
    /* A 24px target even for one-character values, without extra height. */
    min-width: 24px;
    padding: 3px 0;
    margin: -3px 0;
    border: 0;
    border-radius: 3px;
    background: none;
    color: inherit;
    font: inherit;
    text-align: left;
    white-space: pre-wrap;
    overflow-wrap: inherit;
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
    white-space: nowrap;
    cursor: pointer;
    /* Out of the layout until wanted, so it never adds a blank line. */
    display: none;
  }

  &:hover button.render-switch,
  &:focus-within button.render-switch {
    display: inline;
  }
`;

/** A key: one line, unless it is long enough to need a wrapping box. */
export const Key = styled.span`
  white-space: pre;

  &.long {
    display: inline-block;
    width: min(${LONG_KEY}ch, 45vw);
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }

  &.blank {
    color: var(--muted);
  }
`;

/** Renders a key, making empty and whitespace-only keys visible. */
export function KeyText({ name }: { name: string }) {
  const blank = name.trim() === "";
  const classes = [
    "key",
    name.length > LONG_KEY ? "long" : "",
    blank ? "blank" : "",
  ].join(" ");
  return (
    <Key
      className={classes.trim()}
      aria-label={blank ? describeBlank(name) : undefined}
    >
      {blank ? JSON.stringify(name) : name}
    </Key>
  );
}

function describeBlank(text: string) {
  return text === "" ? "empty string" : "whitespace only";
}

/** What a scalar or empty value looks like, and its color class. */
function present(content: unknown): {
  text: string;
  type?: string;
  label?: string;
} {
  if (typeof content === "number" || typeof content === "bigint") {
    return { text: String(content), type: "number" };
  }
  if (typeof content === "boolean" || content === null) {
    return { text: String(content), type: "keyword" };
  }
  if (Array.isArray(content)) {
    return { text: "[]", type: "empty", label: "empty array" };
  }
  if (typeof content === "object") {
    return { text: "{}", type: "empty", label: "empty object" };
  }
  if (typeof content === "string" && content.trim() === "") {
    return {
      text: JSON.stringify(content),
      type: "empty",
      label: describeBlank(content),
    };
  }
  return { text: String(content) };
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

  // Keys are plain text; clicking one is a mouse shortcut for its value.
  if (!allowHTML) {
    return (
      <ContentDisplayContainer onClick={onClick}>
        <KeyText name={String(content)} />
      </ContentDisplayContainer>
    );
  }

  const shown = present(content);
  // Only non-empty strings can hold HTML worth rendering.
  const switchButton =
    typeof content !== "string" || shown.type === "empty" ? null : (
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

  const selected =
    path.length > 0 &&
    path.length === state.currentPath.length &&
    path.every((part, i) => part === state.currentPath[i]);

  return (
    <ContentDisplayContainer onClick={onClick} data-type={shown.type}>
      {!useHTMLRender ? (
        <button
          type="button"
          className="value"
          title={title}
          aria-label={shown.label}
          aria-pressed={selected}
        >
          {shown.text}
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
