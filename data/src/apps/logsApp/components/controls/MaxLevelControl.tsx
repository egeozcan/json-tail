import type { FunctionComponent, PropsWithChildren } from "react";
import { useCallback } from "react";
import { useLogsAppDispatchContext } from "../../hooks/useLogsAppDispatchContext";
import { useLogsAppStateContext } from "../../hooks/useLogsAppStateContext";
import { changeLevel } from "../../actionCreators/changeLevel";
import styled from "styled-components";
import { Select } from "../common/controls";

const Field = styled.label`
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--muted);

  select {
    color: var(--ink);
  }
`;

export interface IMaxLevelControlProps {
  onChangeLevel: (newLevel: number) => void;
  currentLevel: number;
}

export const MaxLevelControl: FunctionComponent<
  PropsWithChildren<IMaxLevelControlProps>
> = ({ onChangeLevel, currentLevel }) => {
  return (
    <Field>
      Depth
      <Select
        value={currentLevel}
        onChange={(e) => onChangeLevel(parseInt(e.target.value))}
      >
        {[...new Array(10).keys()].map((i) => (
          <option key={i} value={i}>
            {i === 0 ? "All" : i}
          </option>
        ))}
      </Select>
    </Field>
  );
};

export const ConnectedMaxLevelControl: FunctionComponent = () => {
  const state = useLogsAppStateContext();
  const dispatch = useLogsAppDispatchContext();
  const onChange = useCallback(
    (newLevel: number) => dispatch(changeLevel(newLevel)),
    [dispatch],
  );

  return (
    <MaxLevelControl currentLevel={state.maxLevel} onChangeLevel={onChange} />
  );
};
