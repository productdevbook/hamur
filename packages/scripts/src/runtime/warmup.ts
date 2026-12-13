import type { AppContext, HeadInput } from "hamur/app"
import type { ScriptTrigger, WarmupStrategy } from "../types.ts"
import type { ResolvedScript } from "./script.ts"
import { DiagnosticError } from "hamur/adapter"
import { HAMUR_E6323 } from "hamur/diagnostics/scripts/HAMUR_E6323"

const PLACEHOLDER = "http://h.invalid"

const STRATEGIES = ["preload", "preconnect", "dns-prefetch"]

const shown = (value: unknown): string => (typeof value === "string" ? JSON.stringify(value) : String(value))

/** `"preload"` for the `"client"` trigger, `false` for the others; anything but `false` and the three names throws. */
export function checkWarmup(strategy: unknown, trigger: ScriptTrigger): false | WarmupStrategy {
  if (strategy === undefined) return trigger === "client" ? "preload" : false
  if (strategy === false || STRATEGIES.includes(strategy as string)) return strategy as false | WarmupStrategy
  throw new DiagnosticError(HAMUR_E6323, { shown: shown(strategy) })
}

/** The attributes of the `<link>` that warms `script` up, or `undefined` for a `preconnect` to the app's own origin. */
export function warmupLink(
  { src, attributes }: ResolvedScript,
  strategy: WarmupStrategy,
  ownOrigin?: string,
): Record<string, string> | undefined {
  const url = new URL(src, ownOrigin ?? PLACEHOLDER)
  const own = url.origin === (ownOrigin ?? PLACEHOLDER)
  const crossorigin: Record<string, string> =
    typeof attributes.crossorigin === "string" ? { crossorigin: attributes.crossorigin } : {}
  if (strategy === "preload") {
    const integrity: Record<string, string> =
      typeof attributes.integrity === "string" ? { integrity: attributes.integrity } : {}
    return { rel: "preload", as: "script", href: src, ...integrity, ...crossorigin, fetchpriority: "low" }
  }
  if (own && strategy === "preconnect") return undefined
  return { rel: strategy, href: url.origin, ...(strategy === "preconnect" ? crossorigin : {}), fetchpriority: "low" }
}

/** The SSR head of a script's warmup; the fixed key makes it one link however many callers there are. */
export function warmupHead(
  app: AppContext,
  script: ResolvedScript,
  strategy: false | WarmupStrategy,
): HeadInput | undefined {
  if (!strategy) return undefined
  const link = warmupLink(script, strategy, app.event?.url.origin)
  return link && { link: [{ key: `hamur-script-warmup:${script.key}`, ...link }] }
}

/** Browser only: adds the warmup `<link>` to `document.head` once per strategy, unless the server already wrote it. */
export function addWarmup(script: ResolvedScript, strategy: WarmupStrategy): void {
  const link = warmupLink(script, strategy, location.origin)
  if (!link) return
  const present = [...document.head.querySelectorAll(`link[rel="${strategy}"]`)].some(
    (tag) => tag.getAttribute("href") === link.href,
  )
  if (present) return
  const tag = document.createElement("link")
  for (const [name, value] of Object.entries(link)) tag.setAttribute(name, value)
  const nonce = (document.head.querySelectorAll('meta[property="csp-nonce"]')[0] as { nonce?: string } | undefined)
    ?.nonce
  if (nonce && strategy === "preload") tag.nonce = nonce
  document.head.append(tag)
}
