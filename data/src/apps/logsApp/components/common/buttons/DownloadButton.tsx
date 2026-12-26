import { IconButton } from "../controls";
import { downloadIcon } from "../icons/downloadIcon";

export function DownloadButton({ href }: { href: string }) {
  return (
    <IconButton
      as="a"
      href={href}
      download
      aria-label="Download log"
      title="Download log"
    >
      {downloadIcon}
    </IconButton>
  );
}
