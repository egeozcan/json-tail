import { useEffect, useState } from "react";

const EVENT = "json-tail:announce";

/**
 * Tells screen reader users about the result of an action that has no other
 * spoken feedback, such as copying a log. Needs a mounted LiveAnnouncer.
 */
export function announce(message: string) {
  window.dispatchEvent(new CustomEvent(EVENT, { detail: message }));
}

/** The polite live region that announce() writes to. Mount it once. */
export function LiveAnnouncer() {
  const [message, setMessage] = useState("");

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const onAnnounce = (e: Event) => {
      // Clear first so that the same message twice is read twice.
      setMessage("");
      clearTimeout(timer);
      timer = setTimeout(() => setMessage((e as CustomEvent).detail), 50);
    };
    window.addEventListener(EVENT, onAnnounce);
    return () => {
      clearTimeout(timer);
      window.removeEventListener(EVENT, onAnnounce);
    };
  }, []);

  return (
    <div className="visually-hidden" role="status" aria-live="polite">
      {message}
    </div>
  );
}
