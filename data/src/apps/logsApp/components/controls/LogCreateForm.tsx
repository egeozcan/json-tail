import type { SubmitEvent, FunctionComponent } from "react";
import { useState } from "react";
import styled from "styled-components";
import { createLogInternal } from "../../actionCreators/createLog";
import { Button, TextArea } from "../common/controls";

export interface ILogFormProps {
  id?: string;
}

const Form = styled.form`
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: end;
  gap: 8px;
`;

export const LogCreateForm: FunctionComponent<ILogFormProps> = ({ id }) => {
  const [text, setText] = useState("");

  const addLog = (e: SubmitEvent) => {
    e.preventDefault();
    createLogInternal(text);
  };

  return (
    <Form id={id} onSubmit={addLog}>
      <TextArea
        aria-label="Log to add"
        placeholder='{"level":"info","msg":"pasted by hand"}'
        value={text}
        autoFocus
        onChange={(e) => setText(e.currentTarget.value)}
      />
      <Button type="submit" $primary>
        Add log
      </Button>
    </Form>
  );
};
