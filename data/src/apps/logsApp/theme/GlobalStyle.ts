import { createGlobalStyle } from "styled-components";

/**
 * Design tokens and base element styles. Every component reads colors and
 * fonts from these custom properties, so the dark theme only redefines them.
 */
export const GlobalStyle = createGlobalStyle`
  :root {
    --paper: #eef1f0;
    --surface: #ffffff;
    --surface-sunk: #f6f8f7;
    --ink: #18201e;
    --muted: #5e6a66;
    --rule: #d5dcd9;
    --rule-strong: #b9c3bf;
    /* Borders that identify a control need 3:1 against their background. */
    --field-border: #7c8783;
    --accent: #2d5bd8;
    --accent-tint: #e6ecfb;
    --on-accent: #ffffff;

    --level-error: #c23a2b;
    --level-warn: #b7791f;
    --level-info: var(--accent);
    --level-debug: #7c8783;

    --value-number: #1a6e50;
    --value-keyword: #7a4cc2;

    --font-ui: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
    --font-data: ui-monospace, "SF Mono", "Cascadia Code", Menlo, Consolas,
      monospace;

    --radius: 6px;
    color-scheme: light;
  }

  @media (prefers-color-scheme: dark) {
    :root {
      --paper: #121617;
      --surface: #191e20;
      --surface-sunk: #15191b;
      --ink: #e2e7e5;
      --muted: #8a9692;
      --rule: #2a3133;
      --rule-strong: #3b4447;
      --field-border: #6c7875;
      --accent: #86a2ff;
      --accent-tint: #1f2a47;
      --on-accent: #0d1430;

      --level-error: #f0776a;
      --level-warn: #e3b04b;
      --level-debug: #6c7875;

      --value-number: #5cc79b;
      --value-keyword: #b79cf0;
      color-scheme: dark;
    }
  }

  *, *::before, *::after {
    box-sizing: border-box;
  }

  body {
    margin: 0;
    background: var(--paper);
    color: var(--ink);
    font: 14px/1.45 var(--font-ui);
    -webkit-font-smoothing: antialiased;
  }

  button, input, select, textarea {
    font: inherit;
    color: inherit;
  }

  /* Present for screen readers, hidden on screen. */
  .visually-hidden {
    position: absolute;
    width: 1px;
    height: 1px;
    margin: -1px;
    padding: 0;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
    border: 0;
  }

  :focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }

  @media (prefers-reduced-motion: reduce) {
    *, *::before, *::after {
      transition: none !important;
    }
  }
`;
