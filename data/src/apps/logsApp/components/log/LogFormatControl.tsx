import styled from "styled-components";
import { Select } from "../common/controls";
import {
  logFormats,
  type FormatChoice,
  type LogFormat,
} from "../../../lib/logFormats/parseLog";

const Field = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 12px;
  margin: 0 0 6px;
  color: var(--muted);
  font-size: 13px;

  select {
    height: 28px;
    margin-left: 8px;
    color: var(--ink);
  }

  [role="alert"] {
    color: var(--level-error);
  }
`;

interface LogFormatControlProps {
  detected: LogFormat;
  choice: FormatChoice;
  failed: boolean;
  onChange: (choice: FormatChoice) => void;
}

export function LogFormatControl({
  detected,
  choice,
  failed,
  onChange,
}: LogFormatControlProps) {
  return (
    <Field>
      <label>
        Format
        <Select
          value={choice}
          onChange={(event) =>
            onChange(event.currentTarget.value as FormatChoice)
          }
        >
          <option value="Auto">Auto ({detected})</option>
          {logFormats.map((format) => (
            <option key={format} value={format}>
              {format}
            </option>
          ))}
        </Select>
      </label>
      {failed && (
        <span role="alert">
          Can’t read this log as {choice}. Showing the original text.
        </span>
      )}
    </Field>
  );
}
