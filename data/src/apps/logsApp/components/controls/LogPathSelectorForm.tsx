import type { SubmitEvent, FunctionComponent } from "react";
import { useState } from "react";
import styled from "styled-components";
import { useLogsAppDispatchContext } from "../../hooks/useLogsAppDispatchContext";
import { AppActionTypes } from "../../enums/AppActionTypes";
import { Button, TextInput } from "../common/controls";

export interface ILofFormProps {}

const Form = styled.form`
  display: flex;
  gap: 8px;
  flex: 1 1 360px;
  max-width: 640px;

  input {
    flex: 1;
  }
`;

export const LogPathSelectorForm: FunctionComponent<ILofFormProps> = () => {
  const [text, setText] = useState("");
  const dispatch = useLogsAppDispatchContext();

  const setPath = (e: SubmitEvent) => {
    e.preventDefault();
    dispatch({
      type: AppActionTypes.SetJsonPath,
      data: {
        path: text,
      },
    });
  };

  return (
    <Form onSubmit={setPath} role="search">
      <TextInput
        aria-label="JSONPath filter"
        placeholder="Filter with JSONPath, e.g. $.user.name"
        value={text}
        onChange={(e) => setText(e.currentTarget.value)}
      />
      <Button type="submit">Apply filter</Button>
    </Form>
  );
};
