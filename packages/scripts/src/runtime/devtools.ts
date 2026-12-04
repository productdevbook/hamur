import type { AppContext } from "hamur/app"
import { SCRIPTS_HOOK } from "../devtools-model.ts"
import type { ScriptStatus, ScriptTrigger } from "../types.ts"
import { peekConsent } from "./consent.ts"
import { specOf } from "./triggers.ts"
import type { ScriptInstance } from "./script.ts"

export interface ScriptRecord {
  key: string
  src: string
  /** `client`, `server`, `manual`, `idle`, `interaction`, `visible`, `consent` or `consent: <category>`, `promise` for any other. */
  trigger: string
  /** Present when the trigger is the consent object or one of its categories. */
  consent?: { category?: string; granted: boolean }
  status: ScriptStatus
  /** Each status the script was in, with `performance.now()` at the change; the first entry is its creation. */
  timeline: Array<{ status: ScriptStatus; at: number }>
  error?: string
}

export interface ConsentRecord {
  /** `accept()` without categories. */
  all: boolean
  granted: string[]
  denied: string[]
}

export interface ScriptsHook {
  readonly version: 1
  list(): ScriptRecord[]
  /** `undefined` when nothing on the page asked for consent. */
  consent(): ConsentRecord | undefined
  /** `performance.now()` of the page. */
  now(): number
}

/** What a trigger is called in the tab. */
export function triggerName(trigger: ScriptTrigger): string {
  if (typeof trigger === "string") return trigger
  const spec = specOf(trigger)
  if (!spec) return "promise"
  if (spec.kind === "consent") return spec.category === undefined ? "consent" : `consent: ${spec.category}`
  if (spec.kind === "element") return typeof spec.trigger === "string" ? spec.trigger : spec.trigger.join(", ")
  return spec.kind
}

export interface DevScriptsHook extends ScriptsHook {
  /** Makes the app's consent object visible to `consent()` before any script asks for it. */
  attach(app: AppContext): void
  track(app: AppContext, instance: ScriptInstance<any>, trigger: ScriptTrigger): void
}

export function createScriptsHook(): DevScriptsHook {
  const apps = new Set<AppContext>()
  const tracked: Array<{
    app: AppContext
    instance: ScriptInstance<any>
    trigger: ScriptTrigger
    timeline: ScriptRecord["timeline"]
  }> = []
  const consentOf = (app: AppContext): ConsentRecord | undefined => {
    const peek = peekConsent(app)
    if (!peek) return undefined
    const granted = Object.entries(peek.chosen)
      .filter(([, on]) => on)
      .map(([name]) => name)
    const denied = [
      ...new Set([
        ...Object.entries(peek.chosen)
          .filter(([, on]) => !on)
          .map(([name]) => name),
        ...peek.categories,
      ]),
    ].filter((name) => !peek.all && !granted.includes(name))
    return { all: peek.all, granted, denied }
  }
  return {
    version: 1,
    now: () => performance.now(),
    attach: (app) => void apps.add(app),
    track(app, instance, trigger) {
      apps.add(app)
      const timeline: ScriptRecord["timeline"] = [{ status: instance.status.get(), at: performance.now() }]
      tracked.push({ app, instance, trigger, timeline })
      instance.status.subscribe((status) => timeline.push({ status, at: performance.now() }))
    },
    list() {
      return tracked.map(({ app, instance, trigger, timeline }) => {
        const spec = typeof trigger === "string" ? undefined : specOf(trigger)
        const state = spec?.kind === "consent" ? consentOf(app) : undefined
        const category = spec?.kind === "consent" ? spec.category : undefined
        const granted = state
          ? state.all || (category === undefined ? state.granted.length > 0 : state.granted.includes(category))
          : false
        const error = instance.error()
        return {
          key: instance.key,
          src: instance.src,
          trigger: triggerName(trigger),
          ...(spec?.kind === "consent"
            ? { consent: { ...(category === undefined ? {} : { category }), granted } }
            : {}),
          status: instance.status.get(),
          timeline: timeline.map((entry) => ({ ...entry })),
          ...(error ? { error: error.message } : {}),
        }
      })
    },
    consent() {
      for (const app of apps) {
        const found = consentOf(app)
        if (found) return found
      }
      return undefined
    },
  }
}

/** The registry of this page: made on first use and set on `window` in `hamur dev`; `undefined` elsewhere. */
export function devHook(): DevScriptsHook | undefined {
  if (typeof document === "undefined" || !(import.meta.dev || import.meta.hot)) return undefined
  const holder = globalThis as Record<string, unknown>
  return (holder[SCRIPTS_HOOK] ??= createScriptsHook()) as DevScriptsHook
}
