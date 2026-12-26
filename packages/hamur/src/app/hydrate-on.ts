import { waitDocument } from "./document-names.ts"
import { escapeHtml } from "../shared/escape.ts"
import { whenIdle } from "./triggers/idle.ts"
import { whenInteraction } from "./triggers/interaction.ts"
import { whenMedia } from "./triggers/media.ts"
import { whenTime } from "./triggers/time.ts"
import { whenVisible } from "./triggers/visible.ts"
import { earlyTaps } from "./early-taps.ts"
import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { HAMUR_E3028 } from "../shared/diagnostics/client/HAMUR_E3028.ts"

export type HydrateOn = "load" | "idle" | "visible" | "interaction" | { media: string } | { time: number } | "never"

export interface HydrateOnOptions {
  rootMargin?: string
  timeout?: number
  events?: string[]
  signal?: AbortSignal
}

export const HYDRATE_ELEMENT = "hamur-hydrate"

const NAMED: ReadonlySet<string> = new Set(["load", "idle", "visible", "interaction", "never"])

function shown(value: unknown): string {
  try {
    return JSON.stringify(value) ?? String(value)
  } catch {
    return String(value)
  }
}

function unknownTrigger(on: unknown): TypeError {
  return new TypeError(
    `defineLazyHydrationComponent: unknown trigger ${shown(on)}; use load, idle, visible, interaction, never, { media } or { time }`,
  )
}

function checkTime(time: unknown): number {
  if (typeof time !== "number" || !Number.isFinite(time) || time < 0) {
    throw new DiagnosticError(HAMUR_E3028, {
      name: "defineLazyHydrationComponent",
      value: typeof time === "number" ? time : shown(time),
    })
  }
  return time
}

/** The `on` attribute of `<hamur-hydrate>` for a trigger; throws the `TypeError` for a value that is not one. */
export function hydrateOnAttribute(on: HydrateOn): string {
  if (typeof on === "string") {
    if (NAMED.has(on)) return on
    throw unknownTrigger(on)
  }
  if (on === null || typeof on !== "object" || Object.keys(on).length !== 1) throw unknownTrigger(on)
  if ("media" in on && typeof on.media === "string") return `media:${on.media}`
  if ("time" in on) return `time:${checkTime(on.time)}`
  throw unknownTrigger(on)
}

/** The trigger an `on` attribute names, the inverse of `hydrateOnAttribute`. */
export function parseHydrateOn(attribute: string): HydrateOn {
  if (NAMED.has(attribute)) return attribute as HydrateOn
  if (attribute.startsWith("media:")) return { media: attribute.slice(6) }
  if (attribute.startsWith("time:")) {
    const rest = attribute.slice(5)
    return { time: checkTime(rest.trim() === "" ? Number.NaN : Number(rest)) }
  }
  throw unknownTrigger(attribute)
}

/** The server markup of a lazily hydrated subtree, for an adapter that renders to a string. */
export function hydrateWrapper(on: HydrateOn, html: string): string {
  return `<${HYDRATE_ELEMENT} on="${escapeHtml(hydrateOnAttribute(on))}">${html}</${HYDRATE_ELEMENT}>`
}

/** Gives `el` once, in order, the taps the page held for it, and holds nothing more for it; call it after the subtree hydrated. */
export function replayInteraction(el: Element): void {
  earlyTaps()?.(el)
}

/**
 * Resolves once when `on` fires for `el`, never rejects, and releases what it watched on firing or on `signal`'s abort;
 * `"interaction"` fires at once when the page already holds a tap for `el`, which `replayInteraction` gives back.
 */
export function whenTriggered(el: Element, on: HydrateOn, options: HydrateOnOptions = {}): Promise<void> {
  hydrateOnAttribute(on)
  if (on === "never" || options.signal?.aborted) return new Promise<void>(() => {})
  const taps = earlyTaps()
  const hold = () => void taps?.lazy.add(el)
  if (taps && typeof on === "object" && "media" in on) {
    const fired = whenMedia(on.media, options)
    // Nothing hydrates while the query does not match, so until then the page around the part answers for it.
    if (matchMedia(on.media).matches) hold()
    else void fired.then(hold)
    return fired
  }
  hold()
  if (on === "load") return Promise.resolve()
  if (on === "idle") return whenIdle(options)
  if (on === "visible") return whenVisible(el, options)
  if (on === "interaction")
    return taps?.held.some(([target]) => taps.rootOf(target) === el) ? Promise.resolve() : whenInteraction(el, options)
  if ("media" in on) return whenMedia(on.media, options)
  return whenTime(on.time, options)
}

/** Releases held taps to the page and browser when the part could not hydrate. */
export function failHydration(el: Element): void {
  earlyTaps()?.(el, true)
}

let deferredApp: object | undefined

/** A deferred part renders synchronously after the adapter's page render has finished collecting imports. */
export function renderDeferred(app: object | undefined, render: () => string): string {
  const previous = deferredApp
  deferredApp = app
  try {
    return render()
  } finally {
    deferredApp = previous
  }
}

/** Shares a lazy import across server renders. Only renders that read it while pending wait for it and retry. */
export function lazyModule<T>(loader: () => Promise<T>): (wait: (loading: Promise<void>) => void) => T | undefined {
  let loading: Promise<void> | undefined
  let result: { value: T } | { error: unknown } | undefined
  return (wait) => {
    if (result) {
      if ("error" in result) throw result.error
      return result.value
    }
    loading ??= loader().then(
      (value) => void (result = { value }),
      (error: unknown) => void (result = { error }),
    )
    if (deferredApp) waitDocument(deferredApp, loading)
    else wait(loading)
    return undefined
  }
}
