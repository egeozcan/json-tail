/** Builds a ws:// or wss:// URL for a path on the page's own host. */
export function webSocketUrl(
  path: string,
  location: Location = document.location,
) {
  const protocol = location.protocol === "https:" ? "wss:" : "ws:";
  return `${protocol}//${location.host}${path}`;
}
