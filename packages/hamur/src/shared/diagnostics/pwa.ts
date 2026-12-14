import type { DiagnosticRow } from "./row.ts"
import { HAMUR_E6210 } from "./pwa/HAMUR_E6210.ts"
import { HAMUR_E6209 } from "./pwa/HAMUR_E6209.ts"
import { HAMUR_E6207 } from "./pwa/HAMUR_E6207.ts"
import { HAMUR_E6206 } from "./pwa/HAMUR_E6206.ts"

export { HAMUR_E6206, HAMUR_E6207, HAMUR_E6209, HAMUR_E6210 }

export const DIAGNOSTICS = {
  HAMUR_E6201: {
    title: "A pwa option has an invalid value",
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
    message: HAMUR_E6206,
    cause: "`usePwa` is called in an app where `@hamur/pwa` is not in `modules`.",
    fix: "Add `@hamur/pwa` to `modules`.",
  },
  HAMUR_E6207: {
    title: "subscribePush has no service worker",
    message: HAMUR_E6207,
    cause: "`subscribePush` finds no service worker: the browser has none, or none became ready in time.",
    fix: "Add `app/sw.ts`, or set `serviceWorker.generate`.",
  },
  HAMUR_E6208: {
    title: "A sendPush argument is not valid",
    cause:
      "`sendPush` got a `vapid` key or subject, a `subscription`, or an option such as `ttl`, `urgency`, `topic`, `timeout` or `payload` that is not valid. The message names the argument.",
    fix: "Fix the argument as the message says.",
  },
  HAMUR_E6209: {
    title: "A push payload is too large",
    message: HAMUR_E6209,
    cause: "The payload given to `sendPush` is over the size a push message holds.",
    fix: "Send less, or send an id and let the worker fetch the rest.",
  },
  HAMUR_E6210: {
    title: "The push service did not answer in time",
    message: HAMUR_E6210,
    cause: "The push service did not answer the request within `timeout`.",
    fix: "Try again, or raise `timeout`.",
  },
} as const satisfies Record<string, DiagnosticRow>
