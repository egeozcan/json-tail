import type { SubmitEvent, FunctionComponent } from "react";
import { useState } from "react";
import styled from "styled-components";
import { createLogInternal } from "../../actionCreators/createLog";
import { Button, TextArea } from "../common/controls";
import { announce } from "../../../lib/announce/announce";
import { FieldError, FieldLabel } from "./fieldText";

export interface ILogFormProps {
  id?: string;
}

const Form = styled.form`
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: end;
  gap: 4px 8px;

  ${FieldLabel}, ${FieldError} {
    grid-column: 1 / -1;
  }

  small {
    grid-column: 1 / -1;
    color: var(--muted);
    font-size: 12px;
  }
`;

export const LogCreateForm: FunctionComponent<ILogFormProps> = ({
  id = "paste-log",
}) => {
  const [text, setText] = useState("");
  const [error, setError] = useState<string>();

  const addLog = (e: SubmitEvent) => {
    e.preventDefault();
    setError(undefined);
    createLogInternal(text)
      .then((response) => {
        if (!response.ok) {
          throw new Error(`the server answered ${response.status}`);
        }
        setText((draft) => (draft === text ? "" : draft));
        announce("Log added");
      })
      .catch((err: Error) => setError(`Could not add the log: ${err.message}`));
  };

  return (
    <Form id={id} onSubmit={addLog}>
      <FieldLabel htmlFor={`${id}-text`}>Log to add</FieldLabel>
      <TextArea
        id={`${id}-text`}
        aria-invalid={error !== undefined}
        aria-describedby={error ? `${id}-error` : `${id}-hint`}
        placeholder='{"level":"info","msg":"pasted by hand"}'
        value={text}
        autoFocus
        onChange={(e) => setText(e.currentTarget.value)}
      />
      <Button type="submit" $primary>
        Add log
      </Button>
      <small id={`${id}-hint`}>
        Paste one record in JSON, JSON5, YAML, TOML, logfmt or plain text.
        Multiple lines stay together.
      </small>
      {error ? (
        <FieldError id={`${id}-error`} role="alert">
          {error}
        </FieldError>
      ) : null}
    </Form>
  );
};
