import type { AppContext } from "hamur/app"
import type { PostConsentTrigger, ScriptConsent } from "../types.ts"
import { idle } from "./script.ts"
import { describeTrigger } from "./triggers.ts"
import { DiagnosticError } from "hamur/adapter"
import { HAMUR_E6324 } from "hamur/diagnostics/scripts/HAMUR_E6324"
import { HAMUR_E6325 } from "hamur/diagnostics/scripts/HAMUR_E6325"

/** What a registry entry with a consent API is told; Google's maps it to Consent Mode v2. */
export interface ConsentListener {
  accept(categories: Record<string, boolean>, window: Window): void
  revoke(window: Window): void
}

const shown = (value: unknown): string => (typeof value === "string" ? JSON.stringify(value) : String(value))

const isThenable = (value: unknown): value is Promise<unknown> =>
  typeof (value as { then?: unknown } | null)?.then === "function"

// `accept()` names no category, so every name a listener asks for reads as granted.
const EVERY = new Proxy<Record<string, boolean>>({}, { get: (_, name) => typeof name === "string" })

/** `"onIdle"`, a promise or nothing; anything else throws. */
export function checkPostConsentTrigger(value: unknown): PostConsentTrigger | undefined {
  if (value === undefined || value === "onIdle" || isThenable(value)) return value
  throw new DiagnosticError(HAMUR_E6324, { shown: shown(value) })
}

/** A promise whose `then` waits on the gate as it is when called, so a trigger read after `revoke()` waits for the next `accept()`. */
class Gated implements Promise<void> {
  readonly [Symbol.toStringTag] = "Promise"
  constructor(private readonly wait: () => Promise<void>) {}
  then<A = void, B = never>(
    fulfilled?: ((value: void) => A | PromiseLike<A>) | null,
    rejected?: ((reason: unknown) => B | PromiseLike<B>) | null,
  ): Promise<A | B> {
    return this.wait().then(fulfilled, rejected)
  }
  catch<B = never>(rejected?: ((reason: unknown) => B | PromiseLike<B>) | null): Promise<void | B> {
    return this.wait().catch(rejected)
  }
  finally(done?: (() => void) | null): Promise<void> {
    return this.wait().finally(done)
  }
}

interface Gate {
  readonly trigger: Promise<void>
  sync(): void
}

function pending(): { promise: Promise<void>; resolve(): void } {
  let resolve!: () => void
  const promise = new Promise<void>((done) => {
    resolve = done
  })
  return { promise, resolve }
}

/** Opens after `after()` once `granted()` holds, and closes again (a fresh pending promise) when it stops holding. */
function createGate(
  granted: () => boolean,
  after: () => Promise<unknown>,
  trigger?: (wait: () => Promise<void>) => Promise<void>,
): Gate {
  let current = pending()
  let open = false
  const wait = (): Promise<void> => current.promise.then(() => (granted() ? undefined : wait()))
  return {
    trigger: trigger ? trigger(wait) : new Gated(wait),
    sync() {
      if (granted()) {
        if (open) return
        open = true
        const opened = current
        after().then(
          () => opened.resolve(),
          () => {},
        )
        return
      }
      if (!open) return
      open = false
      current = pending()
    },
  }
}

class Consent extends Gated implements ScriptConsent {
  constructor(
    wait: () => Promise<void>,
    private readonly state: ConsentState,
  ) {
    super(wait)
  }
  accept(categories?: true | Record<string, boolean>): void {
    this.state.accept(categories)
  }
  revoke(): void {
    this.state.revoke()
  }
  for(category: string): Promise<void> {
    return this.state.category(category)
  }
}

interface ConsentState {
  accept(categories?: true | Record<string, boolean>): void
  revoke(): void
  /** The `consent` option: applied only while the app has not called `accept()` or `revoke()`. */
  input(value: boolean): void
  /** Bumped by every change, so a `consent` promise that resolves after one is dropped. */
  version(): number
  category(name: string): Promise<void>
  listen(listener: ConsentListener): () => void
  peek(): { all: boolean; chosen: Record<string, boolean>; categories: string[] }
}

const states = new WeakMap<ScriptConsent, ConsentState>()

/** A consent object; on the server (`browser` false) nothing is ever granted, so no gated script is loaded or written. */
export function createConsent(browser: boolean, postConsentTrigger?: PostConsentTrigger): ScriptConsent {
  const post = checkPostConsentTrigger(postConsentTrigger)
  let all = false
  let chosen: Record<string, boolean> = {}
  const listeners = new Set<ConsentListener>()
  const categories = new Map<string, Gate>()
  const after = (): Promise<unknown> =>
    post === undefined ? Promise.resolve() : post === "onIdle" ? new Promise<void>((done) => idle(done)) : post
  const grantedFor = (name: string) => all || chosen[name] === true
  const granted = () => all || Object.values(chosen).includes(true)
  const told = () => (all ? EVERY : { ...chosen })

  let version = 0
  let explicit = false
  let inputGranted = false

  const sync = () => {
    main.sync()
    for (const gate of categories.values()) gate.sync()
  }

  const grant = (given?: true | Record<string, boolean>) => {
    version++
    if (given === undefined || given === true) {
      all = true
      chosen = {}
    } else {
      all = false
      chosen = { ...given }
    }
    sync()
    for (const listener of [...listeners]) listener.accept(told(), window)
  }

  const clear = () => {
    version++
    all = false
    chosen = {}
    sync()
    for (const listener of [...listeners]) listener.revoke(window)
  }

  const state: ConsentState = {
    accept(given) {
      if (!browser) return
      explicit = true
      grant(given)
    },
    revoke() {
      if (!browser) return
      explicit = true
      clear()
    },
    input(value) {
      if (!browser || explicit || value === inputGranted) return
      inputGranted = value
      if (value) grant()
      else clear()
    },
    version: () => version,
    category(name) {
      let gate = categories.get(name)
      if (!gate) {
        gate = createGate(() => grantedFor(name), after)
        describeTrigger(gate.trigger, { kind: "consent", category: name })
        categories.set(name, gate)
        gate.sync()
      }
      return gate.trigger
    },
    peek: () => ({ all, chosen: { ...chosen }, categories: [...categories.keys()] }),
    listen(listener) {
      listeners.add(listener)
      if (browser && granted()) listener.accept(told(), window)
      return () => {
        listeners.delete(listener)
      }
    },
  }

  const main = createGate(granted, after, (wait) => new Consent(wait, state))
  const consent = main.trigger as Consent
  describeTrigger(consent, { kind: "consent" })
  states.set(consent, state)
  return consent
}

const consents = new WeakMap<AppContext, ScriptConsent>()

/** The app's one consent object (one per request on the server, one in the browser); the first call's `postConsentTrigger` is kept. */
export function consentOf(app: AppContext, postConsentTrigger?: PostConsentTrigger): ScriptConsent {
  let consent = consents.get(app)
  if (!consent) consents.set(app, (consent = createConsent(typeof document !== "undefined", postConsentTrigger)))
  return consent
}

/** What the app's consent object holds now, for the Scripts tab; `undefined` when the app never made one. */
export function peekConsent(app: AppContext): ReturnType<ConsentState["peek"]> | undefined {
  const consent = consents.get(app)
  return consent ? states.get(consent)?.peek() : undefined
}

const stateOf = (consent: ScriptConsent): ConsentState => {
  const state = states.get(consent)
  if (!state) throw new DiagnosticError(HAMUR_E6325, {})
  return state
}

/** Tells `listener` each `accept()` and `revoke()`, and at once when consent is already granted; returns its remover. */
export function listenConsent(consent: ScriptConsent, listener: ConsentListener): () => void {
  return stateOf(consent).listen(listener)
}

/** The `consent` option as it changes, shared by every caller of the app: `true` accepts every category, `false` after `true` revokes; ignored once the app called `accept()` or `revoke()`. */
export function followConsent(consent: ScriptConsent): (value: boolean | undefined) => void {
  const state = stateOf(consent)
  return (value) => {
    if (value !== undefined) state.input(value)
  }
}

/** A `consent` promise; `true` accepts every category unless consent changed while it was pending, anything else (a rejection too) changes nothing. */
export function readConsent(consent: ScriptConsent, value: Promise<boolean>): void {
  const state = stateOf(consent)
  const started = state.version()
  value.then(
    (granted) => {
      if (granted === true && state.version() === started) state.input(true)
    },
    () => {},
  )
}
