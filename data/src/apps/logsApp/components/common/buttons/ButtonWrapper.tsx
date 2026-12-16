import type { FunctionComponent, PropsWithChildren } from "react";
import { IconButton } from "../controls";

export interface IButtonWrapperProps {
  onClick: (...args: unknown[]) => unknown;
  /** Accessible name; the button itself only shows an icon. */
  label: string;
  className?: string;
  "aria-expanded"?: boolean;
}

export const ButtonWrapper: FunctionComponent<
  PropsWithChildren<IButtonWrapperProps>
> = ({ children, onClick, label, className, ...rest }) => (
  <IconButton
    type="button"
    aria-label={label}
    title={label}
    className={className}
    aria-expanded={rest["aria-expanded"]}
    onClick={() => onClick()}
  >
    {children}
  </IconButton>
);
