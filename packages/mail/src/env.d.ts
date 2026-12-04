declare module "#hamur/mail/config" {
  type Address = import("./types.ts").ParsedAddress
  export const from: Address
  export const replyTo: Address | null
  /** `mail.queue`: each `sendMail` goes through the task `mail:send` unless its `queue` is false. */
  export const queue: boolean
  /** A build of `hamur/test`, where a queued mail is in the outbox once `sendMail` resolved: `callHandler` has no tasks. */
  export const testBuild: boolean
  /** The transport of the run: the configured one, else `outbox` under `hamur dev` and tests. */
  export const transport: import("./types.ts").ResolvedMailTransport | null
  /** True on bun, node and under `hamur dev`, where a transport may keep a connection between sends. */
  export const reuse: boolean
  /** True under `hamur dev`. */
  export const dev: boolean
  /** `site.url` of the config; the server's resolved site is read first. */
  export const siteUrl: string | null
  /** `app.baseURL`, with its trailing slash. */
  export const baseURL: string
  /** The names of the `app/mail/` templates. */
  export const templates: string[]
  /** The language of a template's document. */
  export const lang: string
  export const transports: Partial<
    Record<
      import("./types.ts").MailTransport["type"],
      () => Promise<{ default: import("./transport.ts").OpenTransport }>
    >
  >
}

declare module "#hamur/mail/templates" {
  /** The `renderComponent` of the adapter's server entry; `undefined` while `app/mail/` has no template. */
  export const renderComponent: import("hamur/adapter").AdapterServerEntry["renderComponent"]
  /** Template name → a lazy import of its module in the server build; the default export is the component. */
  export const templates: Record<string, () => Promise<{ default: unknown }>>
}
