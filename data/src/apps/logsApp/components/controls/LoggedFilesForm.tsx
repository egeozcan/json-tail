import type { SubmitEvent, FunctionComponent } from "react";
import { useState } from "react";
import styled from "styled-components";
import {
  addLoggedFile,
  removeLoggedFile,
} from "../../actionCreators/loggedFile";
import { useLogsAppStateContext } from "../../hooks/useLogsAppStateContext";
import { Button, TextInput } from "../common/controls";
import { closeIcon } from "../common/icons/closeIcon";

export interface ILoggedFilesControlProps {}

const Files = styled.ul`
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin: 0;
  padding: 0;
  list-style: none;
  min-width: 0;
`;

const File = styled.li`
  display: inline-flex;
  align-items: center;
  gap: 2px;
  max-width: 420px;
  height: 28px;
  padding: 0 2px 0 10px;
  border: 1px solid var(--rule-strong);
  border-radius: 14px;
  background: var(--surface);
  font: 12px var(--font-data);

  span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    direction: rtl;
    text-align: left;
  }

  button {
    display: inline-grid;
    place-items: center;
    width: 22px;
    height: 22px;
    padding: 0;
    border: 0;
    border-radius: 11px;
    background: transparent;
    color: var(--muted);
    cursor: pointer;

    &:hover {
      background: var(--surface-sunk);
      color: var(--level-error);
    }
  }

  svg {
    width: 14px;
    height: 14px;
  }
`;

const Form = styled.form`
  display: flex;
  gap: 8px;
  margin-left: auto;
  flex: 0 1 380px;

  input {
    flex: 1;
  }
`;

export const LoggedFiles: FunctionComponent<ILoggedFilesControlProps> = () => {
  const [path, setPath] = useState("");
  const [loading, setLoading] = useState(false);
  const state = useLogsAppStateContext();

  const addFile = (e: SubmitEvent) => {
    e.preventDefault();
    setLoading(true);
    addLoggedFile(path, state.host)
      .then(() => {
        setLoading(false);
        setPath("");
      })
      .catch(() => setLoading(false));
  };

  const removeFile = (filePath: string) => {
    setLoading(true);
    removeLoggedFile(filePath, state.host)
      .then(() => {
        setLoading(false);
        setPath("");
      })
      .catch(() => setLoading(false));
  };

  return (
    <>
      <Files aria-label="Tailed files">
        {state.files.map((file) => (
          <File key={file.path} title={file.path}>
            {/* rtl keeps the file name visible when a long path is cut */}
            <span>
              <bdi>{file.path}</bdi>
            </span>
            <button
              type="button"
              aria-label={`Stop tailing ${file.path}`}
              title="Stop tailing"
              disabled={loading}
              onClick={() => removeFile(file.path)}
            >
              {closeIcon}
            </button>
          </File>
        ))}
      </Files>
      <Form onSubmit={addFile}>
        <TextInput
          aria-label="File to tail"
          placeholder="/path/to/file.log"
          value={path}
          onChange={(e) => setPath(e.currentTarget.value)}
          disabled={loading}
        />
        <Button type="submit" disabled={loading}>
          Tail file
        </Button>
      </Form>
    </>
  );
};
