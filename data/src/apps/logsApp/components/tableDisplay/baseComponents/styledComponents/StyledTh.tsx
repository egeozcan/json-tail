import styled from "styled-components";

export const StyledTh = styled.th`
  padding: 3px 20px 3px 10px;
  text-align: left;
  vertical-align: top;
  font-weight: 500;
  color: var(--muted);
  white-space: nowrap;
  width: 1%;

  /* Column headings of an array shown as a table. */
  tr:first-child > &:not(.simpleRow) {
    border-bottom: 1px solid var(--rule-strong);
  }

  /* A key whose value is a nested object or array spans the full row. */
  tr.hasSubTable > & {
    width: auto;
    padding-right: 0;
    white-space: normal;
  }

  .subTable {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 2px 4px;
  }

  .subTable > button {
    order: -1;
  }
`;
