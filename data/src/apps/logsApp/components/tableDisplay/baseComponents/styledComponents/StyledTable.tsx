import styled from "styled-components";

export const StyledTable = styled.table`
  border-collapse: collapse;
  border-spacing: 0;
  width: 100%;
  font: 13px/18px var(--font-data);

  /* Nested tables hang off a guide line so depth stays readable. */
  .subTable > & {
    grid-column: 1 / -1;
    margin: 2px 0 4px 13px;
    width: calc(100% - 13px);
    border-left: 1px solid var(--rule-strong);
  }

  /*
   * Arrays of objects size their columns to the content and break only
   * between words, so a wide table scrolls sideways instead of splitting
   * every value mid-word.
   */
  &.recordTable,
  .subTable > &.recordTable {
    width: auto;
    justify-self: start;
  }

  &.recordTable > tbody > tr > td {
    overflow-wrap: normal;
    min-width: 6ch;
  }

  /* Tables inside a record cell size to their content too. */
  &.recordTable table,
  &.recordTable td.simpleRow,
  &.recordTable .listTable > tbody > tr > td {
    width: auto;
  }

  /* The index column of a list. */
  &.listTable > tbody > tr > th {
    padding-right: 12px;
    text-align: right;
    font-variant-numeric: tabular-nums;
    font-weight: 400;
  }

  &.listTable > tbody > tr > td {
    width: 100%;
  }
`;
