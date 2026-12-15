import type { DiagnosticRow } from "hamur/kit"

export const DIAGNOSTICS = {
  HAMUR_E6201: {
    title: "A pwa option has an invalid value",
    message: "{subject} must be {expected} (got {shown})",
    cause: "A `pwa` option has a value the module does not accept. The message names the option.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E6202: {
    title: "A pwa icon source file does not exist",
    message: "{at} does not exist or is not a file",
    cause: "The source file of a pwa icon does not exist.",
    fix: "Fix the path.",
  },
  HAMUR_E6203: {
    title: "A pwa icon source is not a PNG, JPEG or WebP file",
    message: "{at} is not a PNG, JPEG or WebP file",
    cause: "The source file of a pwa icon is not a PNG, JPEG or WebP image.",
    fix: "Use one of those.",
  },
  HAMUR_E6204: {
    title: "A pwa icon source is not square",
    message: "{at} is {width}x{height}; an app icon is square",
    cause: "The source of a pwa icon is not square.",
    fix: "Use a square image.",
  },
  HAMUR_E6205: {
    title: "A pwa icon source is smaller than its largest size",
    message: "{at} is {width}x{height}; the largest size, {largest}, needs a source at least that large",
    cause: "The source of a pwa icon is smaller than the largest icon size.",
    fix: "Use a larger image.",
  },
  HAMUR_E6206: {
    title: "usePwa runs without @hamur/pwa",
    message: "usePwa() needs the @hamur/pwa module in hamur.config.ts modules",
    cause: "`usePwa` is called in an app where `@hamur/pwa` is not in `modules`.",
    fix: "Add `@hamur/pwa` to `modules`.",
  },
  HAMUR_E6207: {
    title: "subscribePush has no service worker",
    message: "subscribePush needs a service worker (app/sw.ts or serviceWorker.generate)",
    cause: "`subscribePush` finds no service worker: the browser has none, or none became ready in time.",
    fix: "Add `app/sw.ts`, or set `serviceWorker.generate`.",
  },
  HAMUR_E6208: {
    title: "A sendPush argument is not valid",
    message: "sendPush: {subject} must be {expected}",
    cause:
      "`sendPush` got a `vapid` key or subject, a `subscription`, or an option such as `ttl`, `urgency`, `topic`, `timeout` or `payload` that is not valid. The message names the argument.",
    fix: "Fix the argument as the message says.",
  },
  HAMUR_E6209: {
    title: "A push payload is too large",
    message: "sendPush: the payload is {bytes} bytes; a push message holds at most {max}",
    cause: "The payload given to `sendPush` is over the size a push message holds.",
    fix: "Send less, or send an id and let the worker fetch the rest.",
  },
  HAMUR_E6210: {
    title: "The push service did not answer in time",
    message: "sendPush: the push service did not answer within {timeout} ms",
    cause: "The push service did not answer the request within `timeout`.",
    fix: "Try again, or raise `timeout`.",
  },
  HAMUR_E6211: {
    title: "A pwa option has an invalid value (unknown option)",
    message: "{subject} is not an option; use {allowed}",
    cause: "A `pwa` option has a value the module does not accept. The message names the option.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E6212: {
    title: "A sendPush argument is not valid (wrong value)",
    message: "sendPush: {subject} must be {expected} (got {shown})",
    cause:
      "`sendPush` got a `vapid` key or subject, a `subscription`, or an option such as `ttl`, `urgency`, `topic`, `timeout` or `payload` that is not valid. The message names the argument.",
    fix: "Fix the argument as the message says.",
  },
  HAMUR_E6213: {
    title: "A sendPush argument is not valid (sendPush: …)",
    message: "sendPush: {message}",
    cause:
      "`sendPush` got a `vapid` key or subject, a `subscription`, or an option such as `ttl`, `urgency`, `topic`, `timeout` or `payload` that is not valid. The message names the argument.",
    fix: "Fix the argument as the message says.",
    retired: true,
  },
  HAMUR_E6214: {
    title:
      "A sendPush argument is not valid (subscription.endpoint must not be a local or private address (got host …))",
    message: "sendPush: subscription.endpoint must not be a local or private address (got host {hostname})",
    cause:
      "`sendPush` got a `vapid` key or subject, a `subscription`, or an option such as `ttl`, `urgency`, `topic`, `timeout` or `payload` that is not valid. The message names the argument.",
    fix: "Fix the argument as the message says.",
  },
} as const satisfies Record<string, DiagnosticRow>
