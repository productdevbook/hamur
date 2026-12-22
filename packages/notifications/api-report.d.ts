// Written by scripts/api-report.ts from the declarations tsc emits for each entry point; run bun run api-report after a change.

// @hamur/notifications
declare module "@hamur/notifications" {
  export interface HamurNotifications {}
  type MailAddress =
    | string
    | {
        name?: string
        address: string
      }
  export type NotificationName = keyof HamurNotifications extends never ? string : keyof HamurNotifications & string
  export interface NotificationRow {
    id: string
    notification: NotificationName
    data: unknown
    readAt: Date | null
    createdAt: Date
  }
  export interface NotificationsConfig {
    queue?: boolean
    webhook?: {
      url: string
      secret: EnvRef
    }
    table?: string
    connection?: string
  }
  export interface Recipient {
    type: string
    id: string
    email?: MailAddress
    webhook?: WebhookTarget
    prefs?: Record<string, unknown>
  }
  interface WebhookTarget {
    url: string
    secret: EnvRef | string
  }
  export function addNotification(name: string, path: string): void
  const _default: import("hamur/kit").HamurModule<NotificationsConfig, NotificationsConfig>
  export { _default as default }
}

// @hamur/notifications/server
declare module "@hamur/notifications/server" {
  const CHANNELS: readonly ["mail", "database", "broadcast", "webhook"]
  interface HamurNotifications {}
  type MailAddress =
    | string
    | {
        name?: string
        address: string
      }
  interface MailMessage {
    to: MailAddress | MailAddress[]
    cc?: MailAddress | MailAddress[]
    bcc?: MailAddress | MailAddress[]
    from?: MailAddress
    replyTo?: MailAddress
    subject: string
    template?: string
    props?: unknown
    html?: string
    text?: string
    attachments?: Array<{
      filename: string
      content: Uint8Array | Blob | string
      contentType?: string
      cid?: string
    }>
    headers?: Record<string, string>
    tags?: string[]
  }
  export interface Notification<In = unknown> {
    readonly "~types"?: {
      input: In
    }
  }
  type NotificationChannel = (typeof CHANNELS)[number]
  type NotificationInput<N> = N extends keyof HamurNotifications
    ? HamurNotifications[N] extends {
        input: infer I
      }
      ? I
      : unknown
    : unknown
  type NotificationName = keyof HamurNotifications extends never ? string : keyof HamurNotifications & string
  interface NotificationOptions<In, Out> {
    input: StandardSchemaV1<In, Out>
    mail?: (input: Out, to: Recipient) => Omit<MailMessage, "to">
    database?: (input: Out, to: Recipient) => unknown
    broadcast?: (input: Out, to: Recipient) => unknown
    webhook?: (input: Out, to: Recipient) => unknown
    via?: (to: Recipient, input: Out) => readonly NotificationChannel[]
  }
  interface NotificationRow {
    id: string
    notification: NotificationName
    data: unknown
    readAt: Date | null
    createdAt: Date
  }
  interface Recipient {
    type: string
    id: string
    email?: MailAddress
    webhook?: WebhookTarget
    prefs?: Record<string, unknown>
  }
  interface WebhookTarget {
    url: string
    secret: EnvRef | string
  }
  export function defineNotification<In, Out = In>(options: NotificationOptions<In, Out>): Notification<In>
  export function listNotifications(
    to: Pick<Recipient, "type" | "id">,
    options?: {
      unread?: boolean
      limit?: number
      cursor?: string
    },
  ): Promise<CursorPage<NotificationRow>>
  export function markNotificationsRead(
    to: Pick<Recipient, "type" | "id">,
    ids: readonly string[] | "all",
  ): Promise<number>
  export function notificationTopic(to: Pick<Recipient, "type" | "id">): string
  export function notify<N extends NotificationName>(
    to: Recipient | readonly Recipient[],
    name: N,
    input: NotificationInput<N>,
    options?: {
      queue?: boolean
      id?: string
    },
  ): Promise<void>
}

// @hamur/notifications/test
declare module "@hamur/notifications/test" {
  const CHANNELS: readonly ["mail", "database", "broadcast", "webhook"]
  interface DeliveryRecord {
    name: string
    channel: NotificationChannel
    recipient: {
      type: string
      id: string
    }
    payload: unknown
  }
  interface HamurNotifications {}
  type NotificationChannel = (typeof CHANNELS)[number]
  type NotificationName = keyof HamurNotifications extends never ? string : keyof HamurNotifications & string
  export function sentNotifications(options?: { name?: NotificationName }): Promise<DeliveryRecord[]>
}

// @hamur/notifications/diagnostics
declare module "@hamur/notifications/diagnostics" {
  export const DIAGNOSTICS: {
    readonly HAMUR_E6801: {
      readonly title: "A notifications option has an invalid value"
      readonly message: "{subject} must be {expected} (got {shown})"
      readonly cause: "A `notifications` option has a value the module does not accept. The message names the option."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E6802: {
      readonly title: "A notification file without defineNotification"
      readonly message: "{file} must default-export defineNotification({{ ... }})"
      readonly cause: "A file of `server/notifications/` does not export a notification as its default export."
      readonly fix: "Export `defineNotification({ ... })` as the default, or start the file's name with `_` if it is a helper."
    }
    readonly HAMUR_E6803: {
      readonly title: "A notification without a channel"
      readonly message: "{file} has no channel: give it mail, database, broadcast or webhook"
      readonly cause: "The options of `defineNotification` hold none of the channels, so the notification would reach nobody."
      readonly fix: "Add a channel function, such as `mail: (input) => ({ subject, template, props })`."
    }
    readonly HAMUR_E6804: {
      readonly title: "A mail channel without @hamur/mail"
      readonly message: "{place}the mail channel needs mail() in use"
      readonly cause: "The notification has a `mail` channel and the app has no `@hamur/mail` to send it."
      readonly fix: "Add `mail()` to `use`, or remove the `mail` channel."
    }
    readonly HAMUR_E6805: {
      readonly title: "A database channel without its table"
      readonly message: "{file}: the database channel needs @hamur/db and the table {table} in db {connection}; add a migration that creates it"
      readonly cause: "The notification has a `database` channel and the app has no table to keep it in."
      readonly fix: "Add `db()` to `use` and the table `notifications` to a migration, or remove the `database` channel."
    }
    readonly HAMUR_E6806: {
      readonly title: "A broadcast channel on a preset that does not publish"
      readonly message: "{file}: the broadcast channel needs {need}"
      readonly cause: 'The notification has a `broadcast` channel and the preset has no publish and subscribe, as `cloudflare` with `cloudflare.websocket: "worker"` has none.'
      readonly fix: 'Build for `bun`, `node` or `cloudflare` with `"durable"` sockets, or remove the `broadcast` channel.'
    }
    readonly HAMUR_E6807: {
      readonly title: "A notification name with other characters"
      readonly message: "{file}: a notification name segment holds A-Z, a-z, 0-9, _ and - (got {segment})"
      readonly cause: "A notification is named by its path below `server/notifications/`, and a folder or file there has a character that a name cannot have."
      readonly fix: "Rename the folder or file."
    }
    readonly HAMUR_E6808: {
      readonly title: "Notification options the build cannot read"
      readonly message: "{file}: the options of defineNotification are written out (the build reads them)"
      readonly cause: "The build reads a notification's channels from the keys of its options without running the file, and a spread or a computed key hides them."
      readonly fix: "Write each channel as a key of the object."
    }
    readonly HAMUR_E6809: {
      readonly title: "The notifications table lacks a column"
      readonly message: "@hamur/notifications: the notifications table problem"
      readonly cause: "A notification has a `database` channel, and the migrations create its table without a column it needs."
      readonly fix: "Add a migration that gives the table the column, as the `@hamur/notifications` reference lists it."
      readonly retired: true
    }
    readonly HAMUR_E6810: {
      readonly title: "A function of @hamur/notifications got an invalid argument"
      readonly message: "{subject} must be {expected} (got {shown})"
      readonly cause: "`defineNotification`, `listNotifications` or a recipient got a value it does not accept. The message names the call and what it expects."
      readonly fix: "Pass the value the message asks for."
    }
    readonly HAMUR_E6811: {
      readonly title: "The input of a notification is refused by its schema"
      readonly message: "{label}: the input is refused by its schema: {message}{at}"
      readonly cause: "`notify` got an input that the notification's `input` schema does not accept."
      readonly fix: "Pass an input that fits the schema. The message names the first issue."
    }
    readonly HAMUR_E6812: {
      readonly title: "A notification channel gave nothing to send"
      readonly message: "{channel}() of the notification gave nothing to send"
      readonly cause: "The function of a channel returned `undefined`."
      readonly fix: "Return the message the channel sends."
    }
    readonly HAMUR_E6813: {
      readonly title: "A notification function needs the database channel"
      readonly message: "{subject} needs {requirement}"
      readonly cause: "A call reads or writes the inbox of a notification, and no notification of the app has the `database` channel."
      readonly fix: "Add the `database` channel to the notification that fills the inbox."
    }
    readonly HAMUR_E6814: {
      readonly title: "The app names a notification that does not exist"
      readonly message: "Notification {name} not found (notifications: {none})"
      readonly cause: "A call names a notification that is no file of the `notifications` folder of `server/`."
      readonly fix: "Use a name from the list in the message."
    }
    readonly HAMUR_E6815: {
      readonly title: "The webhook secret of a recipient is not whsec_ and base64"
      readonly message: "{subject} must be {expected}"
      readonly cause: "A recipient's webhook secret does not start with `whsec_` or its key is not base64."
      readonly fix: "Give `whsec_` followed by the base64 of the key."
    }
    readonly HAMUR_E6816: {
      readonly title: "The webhook URL of a recipient is refused"
      readonly message: "the webhook URL is refused: {problem}"
      readonly cause: "The URL is not one a server may call: it is not https, or it points at a private address."
      readonly fix: "Use a public https URL."
    }
    readonly HAMUR_E6817: {
      readonly title: "@hamur/notifications/test has no deliveries to read"
      readonly message: "@hamur/notifications/test: no deliveries to read; call setup() from hamur/test in this file or run the tests with the hamur/test/preload"
      readonly cause: "The test did not run `setup()` of `hamur/test`, so the deliveries' folder is unknown."
      readonly fix: "Call `setup()` in the file, or run the tests with `hamur/test/preload`."
    }
    readonly HAMUR_E6818: {
      readonly title: "A notifications option has an invalid value (unknown key)"
      readonly message: "{subject} has no {name} (it takes: {allowed})"
      readonly cause: "A `notifications` option has a value the module does not accept. The message names the option."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E6819: {
      readonly title: "A notifications option has an invalid value (notifications.webhook.url cannot be used: …)"
      readonly message: "notifications.webhook.url cannot be used: {problem}"
      readonly cause: "A `notifications` option has a value the module does not accept. The message names the option."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E6820: {
      readonly title: "A notifications option has an invalid value (wrong value without the value)"
      readonly message: "{subject} must be {expected}"
      readonly cause: "A `notifications` option has a value the module does not accept. The message names the option."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E6821: {
      readonly title: "A function of @hamur/notifications got an invalid argument (defineNotification has no …; it takes …)"
      readonly message: "defineNotification has no {key}; it takes {KEYS}"
      readonly cause: "`defineNotification`, `listNotifications` or a recipient got a value it does not accept. The message names the call and what it expects."
      readonly fix: "Pass the value the message asks for."
    }
    readonly HAMUR_E6822: {
      readonly title: "A function of @hamur/notifications got an invalid argument (wrong value without the value)"
      readonly message: "{subject} must be {expected}"
      readonly cause: "`defineNotification`, `listNotifications` or a recipient got a value it does not accept. The message names the call and what it expects."
      readonly fix: "Pass the value the message asks for."
    }
    readonly HAMUR_E6823: {
      readonly title: "A function of @hamur/notifications got an invalid argument (missing requirement)"
      readonly message: "{subject} needs {requirement}"
      readonly cause: "`defineNotification`, `listNotifications` or a recipient got a value it does not accept. The message names the call and what it expects."
      readonly fix: "Pass the value the message asks for."
    }
    readonly HAMUR_E6824: {
      readonly title: "A function of @hamur/notifications got an invalid argument (The topic of a notification recipient is well-formed text of at most … characters (got …))"
      readonly message: "The topic of a notification recipient is well-formed text of at most {MAX_LENGTH} characters (got {topic})"
      readonly cause: "`defineNotification`, `listNotifications` or a recipient got a value it does not accept. The message names the call and what it expects."
      readonly fix: "Pass the value the message asks for."
    }
    readonly HAMUR_E6825: {
      readonly title: "addNotification got a path the build cannot read"
      readonly message: "addNotification takes an absolute .ts, .js or .mjs path (got {path})"
      readonly cause: "`addNotification` was called with something other than the absolute path of a `.ts`, `.js` or `.mjs` file."
      readonly fix: "Pass `createResolver(import.meta.url).resolve(…)` of the file."
    }
    readonly HAMUR_E6826: {
      readonly title: "addNotification got a name no notification can have"
      readonly message: 'addNotification: a notification name is segments of A-Z, a-z, 0-9, _ and - joined by ":" (got {name})'
      readonly cause: "A module called `addNotification` with a name that has another character or an empty segment."
      readonly fix: "Join the segments with `:`, the module's own name first, as in `shop:order-paid`."
    }
    readonly HAMUR_E6827: {
      readonly title: "addNotification without @hamur/notifications"
      readonly message: "addNotification({name}) needs @hamur/notifications in use; add notifications() to use"
      readonly cause: "A module adds a notification, and the app has no `@hamur/notifications` to send it."
      readonly fix: 'Add `notifications()` to `use`. A module that can do without it asks `hasModule("@hamur/notifications")` first.'
    }
    readonly HAMUR_E6828: {
      readonly title: "Two modules add one notification name"
      readonly message: 'the notification {name} is added twice, by {first} and by {second}; a module starts its names with its own, such as "shop:entry"'
      readonly cause: "Two modules in `use` called `addNotification` with the same name, and `notify` could reach only one of the files."
      readonly fix: "Remove one of the modules. In a module of your own, start the name with the module's."
    }
    readonly HAMUR_E6829: {
      readonly title: "The id of a notification is empty or no string"
      readonly message: "{label}: options.id must be a non-empty string (got {got})"
      readonly cause: "`notify` got an `id` that is empty or no string, so a repeat of the call could not be told from another fact."
      readonly fix: "Pass a string made from the fact, such as `invoice-paid:${invoice.id}`, or leave `id` out."
    }
  }
}
