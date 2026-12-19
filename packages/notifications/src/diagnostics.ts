import type { DiagnosticRow } from "hamur/kit"

export const DIAGNOSTICS = {
  HAMUR_E6801: {
    title: "A notifications option has an invalid value",
    message: "{subject} must be {expected} (got {shown})",
    cause: "A `notifications` option has a value the module does not accept. The message names the option.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E6802: {
    title: "A notification file without defineNotification",
    message: "{file} must default-export defineNotification({{ ... }})",
    cause: "A file of `server/notifications/` does not export a notification as its default export.",
    fix: "Export `defineNotification({ ... })` as the default, or start the file's name with `_` if it is a helper.",
  },
  HAMUR_E6803: {
    title: "A notification without a channel",
    message: "{file} has no channel: give it mail, database, broadcast or webhook",
    cause: "The options of `defineNotification` hold none of the channels, so the notification would reach nobody.",
    fix: "Add a channel function, such as `mail: (input) => ({ subject, template, props })`.",
  },
  HAMUR_E6804: {
    title: "A mail channel without @hamur/mail",
    message: "{place}the mail channel needs mail() in use",
    cause: "The notification has a `mail` channel and the app has no `@hamur/mail` to send it.",
    fix: "Add `mail()` to `use`, or remove the `mail` channel.",
  },
  HAMUR_E6805: {
    title: "A database channel without its table",
    message:
      "{file}: the database channel needs @hamur/db and the table {table} in db {connection}; add a migration that creates it",
    cause: "The notification has a `database` channel and the app has no table to keep it in.",
    fix: "Add `db()` to `use` and the table `notifications` to a migration, or remove the `database` channel.",
  },
  HAMUR_E6806: {
    title: "A broadcast channel on a preset that does not publish",
    message: "{file}: the broadcast channel needs {need}",
    cause:
      'The notification has a `broadcast` channel and the preset has no publish and subscribe, as `cloudflare` with `cloudflare.websocket: "worker"` has none.',
    fix: 'Build for `bun`, `node` or `cloudflare` with `"durable"` sockets, or remove the `broadcast` channel.',
  },
  HAMUR_E6807: {
    title: "A notification name with other characters",
    message: "{file}: a notification name segment holds A-Z, a-z, 0-9, _ and - (got {segment})",
    cause:
      "A notification is named by its path below `server/notifications/`, and a folder or file there has a character that a name cannot have.",
    fix: "Rename the folder or file.",
  },
  HAMUR_E6808: {
    title: "Notification options the build cannot read",
    message: "{file}: the options of defineNotification are written out (the build reads them)",
    cause:
      "The build reads a notification's channels from the keys of its options without running the file, and a spread or a computed key hides them.",
    fix: "Write each channel as a key of the object.",
  },
  HAMUR_E6809: {
    title: "The notifications table lacks a column",
    message: "@hamur/notifications: the notifications table problem",
    cause: "A notification has a `database` channel, and the migrations create its table without a column it needs.",
    fix: "Add a migration that gives the table the column, as the `@hamur/notifications` reference lists it.",
    retired: true,
  },
  HAMUR_E6810: {
    title: "A function of @hamur/notifications got an invalid argument",
    message: "{subject} must be {expected} (got {shown})",
    cause:
      "`defineNotification`, `listNotifications` or a recipient got a value it does not accept. The message names the call and what it expects.",
    fix: "Pass the value the message asks for.",
  },
  HAMUR_E6811: {
    title: "The input of a notification is refused by its schema",
    message: "{label}: the input is refused by its schema: {message}{at}",
    cause: "`notify` got an input that the notification's `input` schema does not accept.",
    fix: "Pass an input that fits the schema. The message names the first issue.",
  },
  HAMUR_E6812: {
    title: "A notification channel gave nothing to send",
    message: "{channel}() of the notification gave nothing to send",
    cause: "The function of a channel returned `undefined`.",
    fix: "Return the message the channel sends.",
  },
  HAMUR_E6813: {
    title: "A notification function needs the database channel",
    message: "{subject} needs {requirement}",
    cause:
      "A call reads or writes the inbox of a notification, and no notification of the app has the `database` channel.",
    fix: "Add the `database` channel to the notification that fills the inbox.",
  },
  HAMUR_E6814: {
    title: "The app names a notification that does not exist",
    message: "Notification {name} not found (notifications: {none})",
    cause: "A call names a notification that is no file of the `notifications` folder of `server/`.",
    fix: "Use a name from the list in the message.",
  },
  HAMUR_E6815: {
    title: "The webhook secret of a recipient is not whsec_ and base64",
    message: "{subject} must be {expected}",
    cause: "A recipient's webhook secret does not start with `whsec_` or its key is not base64.",
    fix: "Give `whsec_` followed by the base64 of the key.",
  },
  HAMUR_E6816: {
    title: "The webhook URL of a recipient is refused",
    message: "the webhook URL is refused: {problem}",
    cause: "The URL is not one a server may call: it is not https, or it points at a private address.",
    fix: "Use a public https URL.",
  },
  HAMUR_E6817: {
    title: "@hamur/notifications/test has no deliveries to read",
    message:
      "@hamur/notifications/test: no deliveries to read; call setup() from hamur/test in this file or run the tests with the hamur/test/preload",
    cause: "The test did not run `setup()` of `hamur/test`, so the deliveries' folder is unknown.",
    fix: "Call `setup()` in the file, or run the tests with `hamur/test/preload`.",
  },
  HAMUR_E6818: {
    title: "A notifications option has an invalid value (unknown key)",
    message: "{subject} has no {name} (it takes: {allowed})",
    cause: "A `notifications` option has a value the module does not accept. The message names the option.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E6819: {
    title: "A notifications option has an invalid value (notifications.webhook.url cannot be used: …)",
    message: "notifications.webhook.url cannot be used: {problem}",
    cause: "A `notifications` option has a value the module does not accept. The message names the option.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E6820: {
    title: "A notifications option has an invalid value (wrong value without the value)",
    message: "{subject} must be {expected}",
    cause: "A `notifications` option has a value the module does not accept. The message names the option.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E6821: {
    title: "A function of @hamur/notifications got an invalid argument (defineNotification has no …; it takes …)",
    message: "defineNotification has no {key}; it takes {KEYS}",
    cause:
      "`defineNotification`, `listNotifications` or a recipient got a value it does not accept. The message names the call and what it expects.",
    fix: "Pass the value the message asks for.",
  },
  HAMUR_E6822: {
    title: "A function of @hamur/notifications got an invalid argument (wrong value without the value)",
    message: "{subject} must be {expected}",
    cause:
      "`defineNotification`, `listNotifications` or a recipient got a value it does not accept. The message names the call and what it expects.",
    fix: "Pass the value the message asks for.",
  },
  HAMUR_E6823: {
    title: "A function of @hamur/notifications got an invalid argument (missing requirement)",
    message: "{subject} needs {requirement}",
    cause:
      "`defineNotification`, `listNotifications` or a recipient got a value it does not accept. The message names the call and what it expects.",
    fix: "Pass the value the message asks for.",
  },
  HAMUR_E6824: {
    title:
      "A function of @hamur/notifications got an invalid argument (The topic of a notification recipient is well-formed text of at most … characters (got …))",
    message:
      "The topic of a notification recipient is well-formed text of at most {MAX_LENGTH} characters (got {topic})",
    cause:
      "`defineNotification`, `listNotifications` or a recipient got a value it does not accept. The message names the call and what it expects.",
    fix: "Pass the value the message asks for.",
  },
  HAMUR_E6825: {
    title: "addNotification got a path the build cannot read",
    message: "addNotification takes an absolute .ts, .js or .mjs path (got {path})",
    cause: "`addNotification` was called with something other than the absolute path of a `.ts`, `.js` or `.mjs` file.",
    fix: "Pass `createResolver(import.meta.url).resolve(…)` of the file.",
  },
  HAMUR_E6826: {
    title: "addNotification got a name no notification can have",
    message: 'addNotification: a notification name is segments of A-Z, a-z, 0-9, _ and - joined by ":" (got {name})',
    cause: "A module called `addNotification` with a name that has another character or an empty segment.",
    fix: "Join the segments with `:`, the module's own name first, as in `shop:order-paid`.",
  },
  HAMUR_E6827: {
    title: "addNotification without @hamur/notifications",
    message: "addNotification({name}) needs @hamur/notifications in use; add notifications() to use",
    cause: "A module adds a notification, and the app has no `@hamur/notifications` to send it.",
    fix: 'Add `notifications()` to `use`. A module that can do without it asks `hasModule("@hamur/notifications")` first.',
  },
  HAMUR_E6828: {
    title: "Two modules add one notification name",
    message:
      'the notification {name} is added twice, by {first} and by {second}; a module starts its names with its own, such as "shop:entry"',
    cause:
      "Two modules in `use` called `addNotification` with the same name, and `notify` could reach only one of the files.",
    fix: "Remove one of the modules. In a module of your own, start the name with the module's.",
  },
  HAMUR_E6829: {
    title: "The id of a notification is empty or no string",
    message: "{label}: options.id must be a non-empty string (got {got})",
    cause:
      "`notify` got an `id` that is empty or no string, so a repeat of the call could not be told from another fact.",
    fix: "Pass a string made from the fact, such as `invoice-paid:${invoice.id}`, or leave `id` out.",
  },
} as const satisfies Record<string, DiagnosticRow>
