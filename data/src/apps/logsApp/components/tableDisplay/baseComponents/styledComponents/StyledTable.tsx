import styled from "styled-components";

export const StyledTable = styled.table`
  border-collapse: collapse;
  border-spacing: 0;
  width: 100%;
  font: 13px/18px var(--font-data);

  /* Nested tables hang off a guide line so depth stays readable. */
  .subTable > & {
    flex-basis: 100%;
    margin: 2px 0 4px 13px;
    width: calc(100% - 13px);
    border-left: 1px solid var(--rule-strong);
  }
`;
