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
  &[scope="col"] {
    border-bottom: 1px solid var(--rule-strong);
  }
`;
