import { BackgroundType, CursorType, Block, Size } from "../Block";
import type {
  FunctionComponent,
  KeyboardEvent,
  PropsWithChildren,
} from "react";

export interface IButtonWrapperProps {
  onClick: (...args: unknown[]) => unknown;
  /** Accessible name; the button itself only shows an icon. */
  label: string;
}

export const ButtonWrapper: FunctionComponent<
  PropsWithChildren<IButtonWrapperProps>
> = ({ children, onClick, label }) => (
  <Block
    role="button"
    tabIndex={0}
    aria-label={label}
    title={label}
    onClick={onClick}
    onKeyDown={(e: KeyboardEvent) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        onClick();
      }
    }}
    background={BackgroundType.Dark}
    cursor={CursorType.Pointer}
    selectable={false}
    size={Size.Contract}
  >
    {children}
  </Block>
);
