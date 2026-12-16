import styled from "styled-components";

export const StyledTr = styled.tr`
  & + & {
    border-top: 1px solid var(--rule);
  }

  &:not(.hasSubTable):hover > th,
  &:not(.hasSubTable):hover > td {
    background: var(--accent-tint);
  }
`;
