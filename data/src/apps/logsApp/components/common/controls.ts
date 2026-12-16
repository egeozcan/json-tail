import styled, { css } from "styled-components";

const field = css`
  height: 32px;
  padding: 0 10px;
  background: var(--surface);
  border: 1px solid var(--field-border);
  border-radius: var(--radius);
  min-width: 0;

  &::placeholder {
    color: var(--muted);
  }

  &:focus-visible {
    outline-offset: 0;
    border-color: var(--accent);
  }

  &:disabled {
    opacity: 0.6;
  }
`;

export const TextInput = styled.input`
  ${field};
  font-family: var(--font-data);
  font-size: 13px;
`;

export const Select = styled.select`
  ${field};
  padding-right: 4px;
`;

export const TextArea = styled.textarea`
  ${field};
  height: auto;
  min-height: 96px;
  padding: 8px 10px;
  width: 100%;
  resize: vertical;
  font-family: var(--font-data);
  font-size: 13px;
`;

export interface IButtonProps {
  $primary?: boolean;
}

export const Button = styled.button<IButtonProps>`
  height: 32px;
  padding: 0 12px;
  border-radius: var(--radius);
  border: 1px solid var(--field-border);
  background: var(--surface);
  white-space: nowrap;
  cursor: pointer;

  &:hover {
    border-color: var(--ink);
  }

  &[aria-expanded="true"] {
    background: var(--accent-tint);
    border-color: var(--accent);
  }

  &:disabled {
    opacity: 0.6;
    cursor: default;
  }

  ${(props) =>
    props.$primary &&
    css`
      background: var(--accent);
      border-color: var(--accent);
      color: var(--on-accent);
      font-weight: 600;

      &:hover {
        border-color: var(--accent);
        filter: brightness(1.08);
      }
    `}
`;

/** A square, borderless button that only shows an icon. */
export const IconButton = styled.button`
  display: inline-grid;
  place-items: center;
  width: 28px;
  height: 28px;
  padding: 0;
  border: 0;
  border-radius: var(--radius);
  background: transparent;
  color: var(--muted);
  cursor: pointer;
  flex: none;

  &:hover {
    background: var(--surface-sunk);
    color: var(--ink);
  }

  svg {
    width: 16px;
    height: 16px;
  }
`;
