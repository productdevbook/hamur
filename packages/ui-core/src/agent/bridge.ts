import { realm, watchInstances } from '../primitive'
import type { AnyInstance, BoundPart } from '../primitive'
import { actionSpecs, checkSchema } from './schema'

/** Resolves when the instance has no async action pending (decision 210, row 15). */
const settledOf = (instance: AnyInstance) =>
  new Promise<void>((resolve) => {
    const stop = instance.watch((tracker) => {
      if ((instance.view(tracker).state as { pending?: unknown }).pending) return
      resolve()
      queueMicrotask(() => stop())
    })
  })

/** What the page says about an element and its ancestors (the marks). */
export interface Marks {
  /** Inside `data-agent-hidden`: left out, as if not on the page. */
  readonly hidden: boolean
  /** Inside `data-agent-secret`: its values read `"[redacted]"`. */
  readonly secret: boolean
  /** The text of the nearest `data-agent-confirm`: a step needs a person's yes. */
  readonly confirm: string | undefined
}

/**
 * The element facts the bridge needs, read from the parts the binding runtime bound. dom's
 * `createPageReader` is the one for a page; core reads no DOM.
 */
export interface PageReader {
  /** Whether the part's element is in the document and rendered. */
  visible(part: BoundPart): boolean
  marks(part: BoundPart): Marks
  /** The element's accessible name. */
  label(part: BoundPart): string
  /** The element's text, for a list's item. */
  text(part: BoundPart): string
  /** Whether `inner`'s element is `outer`'s or inside it. */
  contains(outer: BoundPart, inner: BoundPart): boolean
  /** Negative when `a`'s element comes before `b`'s in the document. */
  compare(a: BoundPart, b: BoundPart): number
  /** Whether the part takes no press now (its state is disabled). */
  held(part: BoundPart): boolean
  /** Runs the part's declared `press` through the binding runtime. */
  press(part: BoundPart): void
  /** Resolves once the frameworks have rendered what a step changed. */
  settle(): Promise<void>
}

export type AgentState = Record<string, unknown>

/** A rendered part with a role or an ARIA state, from its slot's `attrs` (decision 93). */
export interface AgentPart {
  readonly slot: string
  readonly role?: string
  /** Its ARIA states and properties, named without `aria-`; no id reference and no text. */
  readonly aria: Readonly<Record<string, string>>
}

/** A component on the page, as `snapshot` and `query` give it. */
export interface AgentEntry {
  /** Stable while the component stays on the page. */
  readonly ref: string
  /** Its primitive's name. */
  readonly kind: string
  /** Its accessible name, cut to 200 characters. */
  readonly label: string
  readonly state: AgentState
  /** The actions it takes now, from its primitive's `agent.actions`. */
  readonly actions: readonly string[]
  /** The parts a `press` step may name now. */
  readonly press: readonly string[]
  /** Its rendered parts with a role or an ARIA state, in its slots' order. */
  readonly parts: readonly AgentPart[]
  /** The list items `query` matched, when it matched none by the label. */
  readonly items?: readonly string[]
}

export interface AgentQuery {
  /** Every word of it must be a whole word of the label or of one list item. */
  readonly text?: string
  /** The ref of a component the results sit inside. */
  readonly within?: string
  /** A primitive's name. */
  readonly kind?: string
}

export type AgentStep = {
  readonly ref?: string
  readonly label?: string
} & (
  | { readonly action: string; readonly args?: Record<string, unknown> }
  | { readonly press: string }
)

export type AgentStepResult =
  | { readonly ok: true; readonly ref: string; readonly changed: AgentState }
  | {
      readonly ok: false
      readonly ref?: string
      readonly reason: string
      /** The components a label named, when it named more than one. */
      readonly refs?: readonly string[]
    }

export interface AgentResult {
  readonly ok: boolean
  /** One result per step run; a failed step is the last. */
  readonly steps: readonly AgentStepResult[]
}

/** What `allow` is asked: a step on a component inside `data-agent-confirm`. */
export interface AllowRequest {
  readonly ref: string
  readonly step: AgentStep
  /** The mark's text. */
  readonly text: string
}

/** What `registerTools`' `allow` is asked: every step the browser's agent runs. */
export interface ToolAllowRequest {
  readonly ref: string
  readonly step: AgentStep
  /** The text of the nearest `data-agent-confirm`, when the component is inside one. */
  readonly text: string | undefined
}

/** A caller of `act` beside the agent's own `allow`: `registerTools`' for the browser's agent. */
export interface ActCaller {
  readonly allow: (request: ToolAllowRequest) => boolean | Promise<boolean>
  readonly signal?: AbortSignal | undefined
}

export interface BridgeOptions {
  readonly reader: PageReader
  /** Decides a step that needs a person; without it such a step fails. */
  readonly allow?: ((request: AllowRequest) => boolean | Promise<boolean>) | undefined
  /** How long `allow` may take, in milliseconds (default 30,000). */
  readonly timeout?: number | undefined
}

export interface Agent {
  snapshot(): AgentEntry[]
  query(query?: AgentQuery): AgentEntry[]
  act(input: { readonly steps: readonly AgentStep[] }): Promise<AgentResult>
  /** Stops following the page. */
  destroy(): void
}

const LIMIT = 200
const REDACTED = '[redacted]'
// Id references and text: page ids that differ per framework, and the label the entry already has.
const NOT_STATE =
  /^aria-(?:activedescendant|controls|describedby|description|details|errormessage|flowto|label|labelledby|owns)$/

const callers = new WeakMap<
  Agent,
  (input: { readonly steps: readonly AgentStep[] }, caller: ActCaller) => Promise<AgentResult>
>()

/** Runs `act` on an agent `createBridge` made, with `caller`'s `allow` after the agent's own. */
export const actFor = (agent: Agent) => callers.get(agent)

/** Page text is data: whitespace folded, cut to 200 characters. */
export const pageText = (text: string) => text.replace(/\s+/g, ' ').trim().slice(0, LIMIT)
const words = (text: string) => text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []
const hasWords = (text: string, wanted: string[]) => {
  const own = new Set(words(text))
  return wanted.every((word) => own.has(word))
}
const list = (names: readonly string[]) => (names.length ? names.join(', ') : 'none')

/**
 * The agent bridge (01 · Layers, Page; rule 15): `snapshot`, `query` and `act` over the kept
 * instances and each primitive's `agent.actions`. The page's facts come from `reader`.
 */
export function createBridge({ reader, allow, timeout = 30_000 }: BridgeOptions): Agent {
  const live = new Set<AnyInstance>()
  const refs = new Map<AnyInstance, string>()
  let next = 0
  const unwatch = watchInstances({
    kept: (instance) => live.add(instance),
    destroyed(instance) {
      live.delete(instance)
      refs.delete(instance)
    },
  })

  interface Found {
    readonly instance: AnyInstance
    readonly main: BoundPart
    readonly parts: BoundPart[]
    readonly marks: Marks
  }
  const found = (): Found[] => {
    const bound = new Map<AnyInstance, BoundPart[]>()
    for (const part of realm.parts.keys()) {
      if (live.has(part.instance) && reader.visible(part)) {
        const parts = bound.get(part.instance)
        if (parts) parts.push(part)
        else bound.set(part.instance, [part])
      }
    }
    const all: Found[] = []
    for (const [instance, parts] of bound) {
      if (instance.destroyed) continue
      // In its slots' order: the first slot bound is the component's element.
      const order = Object.keys(instance.primitive.slots)
      parts.sort((a, b) => order.indexOf(a.slot) - order.indexOf(b.slot))
      const main = parts[0]
      if (!main) continue
      const marks = reader.marks(main)
      if (!marks.hidden) all.push({ instance, main, parts, marks })
    }
    all.sort((a, b) => reader.compare(a.main, b.main))
    for (const { instance } of all) {
      if (!refs.has(instance)) refs.set(instance, `c${(next += 1)}`)
    }
    return all
  }

  const disabled = ({ instance, parts }: Found) => {
    if (!('root' in instance.primitive.slots)) {
      return Boolean((instance.options as { disabled?: unknown }).disabled)
    }
    const props = parts.find((part) => part.slot === 'root')?.props
    return Boolean(
      (instance.part('root' as never, props).evaluate(props).state as { disabled?: unknown })
        ?.disabled,
    )
  }
  const actionsOf = (item: Found) => (disabled(item) ? [] : actionSpecs(item.instance.primitive))
  const pressesOf = (item: Found) =>
    disabled(item)
      ? []
      : item.parts.filter(
          (part, index, parts) =>
            item.instance.primitive.slots[part.slot].press.length > 0 &&
            !reader.held(part) &&
            parts.findIndex((other) => other.slot === part.slot) === index,
        )

  const stateOf = ({ instance }: Found): AgentState => {
    const keys = new Set<string>()
    for (const [key, descriptor] of Object.entries(instance.primitive.options)) {
      if (descriptor.controlled) keys.add(key)
    }
    for (const spec of actionSpecs(instance.primitive)) for (const key of spec.keys) keys.add(key)
    const state: AgentState = {}
    for (const key of keys) {
      const value =
        key in (instance.state as object)
          ? (instance.state as AgentState)[key]
          : (instance.options as AgentState)[key]
      state[key] = value
    }
    return state
  }
  const redact = (state: AgentState, { marks }: Found) => {
    if (!marks.secret) return state
    const out: AgentState = {}
    for (const key in state) out[key] = REDACTED
    return out
  }

  const partsOf = ({ instance, parts, marks }: Found) => {
    const out: AgentPart[] = []
    for (const { slot, props } of parts) {
      const { attrs } = instance.part(slot as never, props).evaluate(props)
      // Hidden from assistive technology, as from an agent: a hidden input, an arrow.
      if (attrs['aria-hidden'] === 'true') continue
      const aria: Record<string, string> = {}
      let some = false
      for (const name in attrs) {
        const value = attrs[name]
        if (value == null || !name.startsWith('aria-') || NOT_STATE.test(name)) continue
        aria[name.slice(5)] = marks.secret ? REDACTED : String(value)
        some = true
      }
      const role = attrs.role
      if (role != null) out.push({ slot, role: String(role), aria })
      else if (some) out.push({ slot, aria })
    }
    return out
  }

  const entryOf = (item: Found): AgentEntry => ({
    ref: refs.get(item.instance)!,
    kind: item.instance.primitive.name,
    label: pageText(reader.label(item.main)),
    state: redact(stateOf(item), item),
    actions: actionsOf(item).map((spec) => spec.name),
    press: pressesOf(item).map((part) => part.slot),
    parts: partsOf(item),
  })

  const snapshot = () => found().map(entryOf)

  function query({ text = '', within, kind }: AgentQuery = {}) {
    const all = found()
    const outer =
      within === undefined ? undefined : all.find((item) => refs.get(item.instance) === within)
    if (within !== undefined && !outer) return []
    const wanted = words(text)
    const results: AgentEntry[] = []
    for (const item of all) {
      if (kind !== undefined && item.instance.primitive.name !== kind) continue
      if (item === outer) continue
      if (outer && !outer.parts.some((part) => reader.contains(part, item.main))) continue
      const entry = entryOf(item)
      if (hasWords(entry.label, wanted)) {
        results.push(entry)
        continue
      }
      const items = item.parts
        .filter((part) => part.slot === 'item')
        .map((part) => pageText(reader.text(part)))
        .filter((itemText) => wanted.length > 0 && hasWords(itemText, wanted))
      if (items.length) results.push({ ...entry, items })
    }
    return results
  }

  const ask = <R>(
    check: (request: R) => boolean | Promise<boolean>,
    request: R,
    signal: AbortSignal | undefined,
  ) =>
    new Promise<boolean | 'timeout' | 'cancelled'>((resolve, reject) => {
      const cancel = () => done(resolve, 'cancelled')
      const timer = setTimeout(() => done(resolve, 'timeout'), timeout)
      const done = <V>(settle: (value: V) => void, value: V) => {
        clearTimeout(timer)
        signal?.removeEventListener('abort', cancel)
        settle(value)
      }
      signal?.addEventListener('abort', cancel)
      Promise.resolve()
        .then(() => check(request))
        .then(
          (answer) => done(resolve, answer === true),
          (error) => done(reject, error),
        )
    })

  async function runStep(step: AgentStep, caller?: ActCaller): Promise<AgentStepResult> {
    const signal = caller?.signal
    if (signal?.aborted) return { ok: false, ref: step.ref, reason: 'Cancelled by the caller' }
    const all = found()
    let item: Found | undefined
    if (step.ref !== undefined) {
      item = all.find((candidate) => refs.get(candidate.instance) === step.ref)
    } else if (step.label !== undefined) {
      const label = pageText(step.label)
      const named = all.filter(
        (candidate) => pageText(reader.label(candidate.main)).toLowerCase() === label.toLowerCase(),
      )
      if (named.length > 1) {
        const both = named.map((candidate) => refs.get(candidate.instance)!)
        return { ok: false, reason: `The label "${label}" names ${both.join(' and ')}`, refs: both }
      }
      item = named[0]
    }
    if (!item) {
      return { ok: false, reason: `Not found: ${step.ref ?? JSON.stringify(step.label ?? '')}` }
    }
    const ref = refs.get(item.instance)!
    const { instance } = item
    const name = instance.primitive.name
    let run: () => void
    let marks = item.marks
    if ('press' in step) {
      const part = pressesOf(item).find((candidate) => candidate.slot === step.press)
      if (!part) {
        return {
          ok: false,
          ref,
          reason: `${name} ${ref} has no part "${step.press}" to press now. Its parts: ${list(pressesOf(item).map((candidate) => candidate.slot))}`,
        }
      }
      marks = reader.marks(part)
      run = () => reader.press(part)
    } else {
      const available = actionsOf(item)
      const spec = available.find((candidate) => candidate.name === step.action)
      if (!spec) {
        return {
          ok: false,
          ref,
          reason: `${name} ${ref} has no action "${step.action}" now. Its actions: ${list(available.map((candidate) => candidate.name))}`,
        }
      }
      const args = step.args ?? {}
      const error = checkSchema(spec.args, args, 'args')
      if (error) return { ok: false, ref, reason: `${spec.name}: ${error}` }
      run = () => {
        const api = instance.as('agent') as Record<string, (...values: unknown[]) => unknown>
        const values = spec.keys.map((key) => args[key])
        if (spec.call) api[spec.call](...values)
        else api['~change'](spec.keys[0], values[0], { reason: 'none' })
      }
    }
    const text = marks.confirm
    const asks: [(request: any) => boolean | Promise<boolean>, string][] = []
    if (text !== undefined) {
      if (!allow) return { ok: false, ref, reason: `Needs a person: ${text}` }
      asks.push([allow, 'allow'])
    }
    if (caller) asks.push([caller.allow, "registerTools' allow"])
    for (const [check, by] of asks) {
      const answer = await ask(check, { ref, step, text }, signal)
      const what = text === undefined ? ref : text
      if (answer === 'cancelled') return { ok: false, ref, reason: 'Cancelled by the caller' }
      if (answer === 'timeout') {
        return { ok: false, ref, reason: `No answer from ${by} in ${timeout} ms: ${what}` }
      }
      if (!answer) return { ok: false, ref, reason: `Refused by ${by}: ${what}` }
      if (instance.destroyed) return { ok: false, ref, reason: `Not found: ${ref}` }
    }
    const before = stateOf(item)
    // Every change the step makes carries the agent's source, through the user api too.
    realm.source = 'agent'
    try {
      run()
    } finally {
      realm.source = undefined
    }
    await settledOf(instance)
    await reader.settle()
    const after = stateOf(item)
    const changed: AgentState = {}
    for (const key in after) {
      if (!Object.is(before[key], after[key])) changed[key] = after[key]
    }
    return { ok: true, ref, changed: redact(changed, item) }
  }

  async function act(
    { steps }: { readonly steps: readonly AgentStep[] },
    caller?: ActCaller,
  ): Promise<AgentResult> {
    const results: AgentStepResult[] = []
    for (const step of steps) {
      const result = await runStep(step, caller)
      results.push(result)
      if (!result.ok) return { ok: false, steps: results }
    }
    return { ok: true, steps: results }
  }

  const agent: Agent = {
    snapshot,
    query,
    act: (input) => act(input),
    destroy() {
      unwatch()
      live.clear()
      refs.clear()
    },
  }
  callers.set(agent, act)
  return agent
}
