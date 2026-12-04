export {};
type SocketEntry<H> = H extends { readonly "~websocket"?: infer E } ? NonNullable<E> : never;
declare module "hamur/app" {
  interface HamurWebSocketRoutes {
    static: {
      "/api/chat": SocketEntry<typeof import("../../server/chat")["chat"]>;
    };
    dynamic: [
      [
        { path: ["ws", "plain", string]; entry: SocketEntry<typeof import("../../server/chat")["plain"]> },
        { path: ["ws", string]; entry: SocketEntry<typeof import("../../server/chat")["room"]> },
        { path: ["ws", string, ...string[]]; entry: { message: string | BufferSource | Blob; send: string | ArrayBuffer } },
      ],
    ];
  }
}
