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
`;
