import type { FunctionComponent } from "react";
import { useState } from "react";
import styled from "styled-components";
import { ConnectedResetControl } from "./ResetControl";
import { LogCreateForm } from "./LogCreateForm";
import { LogPathSelectorForm } from "./LogPathSelectorForm";
import { ConnectedMaxLevelControl } from "./MaxLevelControl";
import { LoggedFiles } from "./LoggedFilesForm";
import { Button } from "../common/controls";

const Bar = styled.header`
  position: sticky;
  top: 0;
  z-index: 1;
  display: grid;
  gap: 10px;
  padding: 12px 16px;
  background: var(--paper);
  border-bottom: 1px solid var(--rule);
`;

const Line = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 16px;
`;

const Wordmark = styled.h1`
  margin: 0;
  font: 600 15px/32px var(--font-data);
  letter-spacing: -0.01em;
`;

const Push = styled.div`
  display: flex;
  gap: 8px;
  margin-left: auto;
`;

export const Controls: FunctionComponent = () => {
  const [pasting, setPasting] = useState(false);

  return (
    <Bar>
      <Line>
        <Wordmark>json-tail</Wordmark>
        <LoggedFiles />
      </Line>
      <Line>
        <LogPathSelectorForm />
        <ConnectedMaxLevelControl />
        <Push>
          <Button
            type="button"
            aria-pressed={pasting}
            aria-controls="paste-log"
            onClick={() => setPasting((p) => !p)}
          >
            Paste log
          </Button>
          <ConnectedResetControl />
        </Push>
      </Line>
      {pasting ? <LogCreateForm id="paste-log" /> : null}
    </Bar>
  );
};
