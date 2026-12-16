import type { FunctionComponent, PropsWithChildren } from "react";
import { useEffect, useRef, useState } from "react";

export interface IScrollAreaProps {
  className?: string;
  label: string;
}

/**
 * A box that scrolls sideways when its content is too wide. Only then does it
 * join the tab order, so keyboard users can scroll it with the arrow keys.
 */
export const ScrollArea: FunctionComponent<
  PropsWithChildren<IScrollAreaProps>
> = ({ className, label, children }) => {
  const ref = useRef<HTMLDivElement>(null);
  const [overflowing, setOverflowing] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === "undefined") {
      return;
    }
    const check = () => setOverflowing(el.scrollWidth > el.clientWidth + 1);
    // Width changes with the window; content changes as values expand.
    const resizes = new ResizeObserver(check);
    resizes.observe(el);
    const mutations = new MutationObserver(check);
    mutations.observe(el, { childList: true, subtree: true });
    check();
    return () => {
      resizes.disconnect();
      mutations.disconnect();
    };
  }, []);

  return (
    <div
      ref={ref}
      className={className}
      tabIndex={overflowing ? 0 : undefined}
      role={overflowing ? "region" : undefined}
      aria-label={overflowing ? label : undefined}
    >
      {children}
    </div>
  );
};
