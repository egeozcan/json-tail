import { act } from "@testing-library/react";

/**
 * Stand-in for the browser WebSocket. Install it with
 * `vi.stubGlobal("WebSocket", FakeWebSocket)` and push server messages
 * with `FakeWebSocket.get("/tail").receive(...)`.
 */
export class FakeWebSocket {
  static instances: FakeWebSocket[] = [];

  onmessage: ((event: MessageEvent<string>) => void) | null = null;
  closed = false;

  constructor(public url: string) {
    FakeWebSocket.instances.push(this);
  }

  close() {
    this.closed = true;
  }

  /** Delivers one websocket frame from the server. */
  receive(data: unknown) {
    const text = typeof data === "string" ? data : JSON.stringify(data);
    act(() => this.onmessage?.({ data: text } as MessageEvent<string>));
  }

  /** The most recent open socket whose URL ends with path. */
  static get(path: string): FakeWebSocket {
    const socket = FakeWebSocket.instances.findLast(
      (s) => s.url.endsWith(path) && !s.closed,
    );
    if (!socket) {
      throw new Error(`no open websocket for ${path}`);
    }
    return socket;
  }

  static reset() {
    FakeWebSocket.instances = [];
  }
}
