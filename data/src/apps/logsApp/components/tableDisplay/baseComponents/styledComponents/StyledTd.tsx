import styled from "styled-components";

export const StyledTd = styled.td`
  padding: 3px 10px;
  text-align: left;
  vertical-align: top;
  color: var(--ink);
  overflow-wrap: anywhere;

  &.odd {
    background: var(--surface-sunk);
  }

  &.simpleRow {
    width: 100%;
  }

  /* A key whose value is a nested object or array spans the full row. */
  /* Toggle and key on the first line, the nested table below them. */
  .subTable {
    display: grid;
    grid-template-columns: auto auto minmax(0, 1fr);
    align-items: center;
    gap: 2px 4px;
  }

  .subTable > button {
    order: -1;
  }

  .subTable > .key {
    color: var(--muted);
    font-weight: 500;
  }
`;
