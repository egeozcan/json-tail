import type { FunctionComponent, PropsWithChildren } from "react";
import { resetLogs } from "../../actionCreators/resetLogs";
import { useLogsAppDispatchContext } from "../../hooks/useLogsAppDispatchContext";
import { Button } from "../common/controls";

export interface IResetControlProps {
  onReset: () => void;
}

export const ResetControl: FunctionComponent<
  PropsWithChildren<IResetControlProps>
> = ({ onReset }) => (
  <Button type="button" onClick={() => onReset()}>
    Clear logs
  </Button>
);

export const ConnectedResetControl: FunctionComponent = () => {
  const dispatch = useLogsAppDispatchContext();

  return <ResetControl onReset={() => dispatch(resetLogs())} />;
};
