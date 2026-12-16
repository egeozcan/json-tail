import { ButtonWrapper } from "./ButtonWrapper";
import { copyIcon } from "../icons/copyIcon";
import type { FunctionComponent, PropsWithChildren } from "react";

export interface TextCopyButtonProps {
  getCopyString: () => string;
  onCopied?: () => void;
}

export const TextCopyButton: FunctionComponent<
  PropsWithChildren<TextCopyButtonProps>
> = ({ getCopyString, onCopied }) => (
  <ButtonWrapper
    label="Copy log"
    onClick={() =>
      navigator.clipboard.writeText(getCopyString()).then(onCopied, () => {})
    }
  >
    {copyIcon}
  </ButtonWrapper>
);
