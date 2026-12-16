import type { SubmitEvent, FunctionComponent } from "react";
import { useState } from "react";
import styled from "styled-components";
import { useLogsAppDispatchContext } from "../../hooks/useLogsAppDispatchContext";
import { AppActionTypes } from "../../enums/AppActionTypes";
import { Button, TextInput } from "../common/controls";
import { isValidJsonPath } from "../../../lib/jsonPath/jsonPath";
import { announce } from "../../../lib/announce/announce";
import { FieldError, FieldLabel } from "./fieldText";

export interface ILofFormProps {}

const Form = styled.form`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 8px;
  flex: 1 1 420px;
  max-width: 720px;

  input {
    flex: 1;
  }

  ${FieldError} {
    flex-basis: 100%;
  }
`;

export const LogPathSelectorForm: FunctionComponent<ILofFormProps> = () => {
  const [text, setText] = useState("");
  const [invalid, setInvalid] = useState(false);
  const dispatch = useLogsAppDispatchContext();

  const setPath = (e: SubmitEvent) => {
    e.preventDefault();
    const path = text.trim();
    const isInvalid = path !== "" && !isValidJsonPath(path);
    setInvalid(isInvalid);
    // An invalid path clears the filter, like an empty one.
    dispatch({
      type: AppActionTypes.SetJsonPath,
      data: {
        path,
      },
    });
    if (!isInvalid) {
      announce(path ? `Showing ${path} of each log` : "Filter cleared");
    }
  };

  return (
    <Form onSubmit={setPath} role="search">
      <FieldLabel htmlFor="jsonpath-filter">JSONPath filter</FieldLabel>
      <TextInput
        id="jsonpath-filter"
        placeholder="$.user.name"
        value={text}
        aria-invalid={invalid}
        aria-describedby={invalid ? "jsonpath-error" : undefined}
        onChange={(e) => {
          setText(e.currentTarget.value);
          setInvalid(false);
        }}
      />
      <Button type="submit">Apply filter</Button>
      {invalid ? (
        <FieldError id="jsonpath-error" role="alert">
          That is not a valid JSONPath expression. Paths start with $, for
          example $.user.name or $..items[0]. Logs are shown unfiltered.
        </FieldError>
      ) : null}
    </Form>
  );
};
