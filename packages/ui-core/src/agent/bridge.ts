import { prepare, same, applicable, readKey } from './actions'
import { catalogs, type AgentChoice } from './collection'
import { realm, watchInstances } from '../primitive'
import type { AnyInstance, BoundPart } from '../primitive'
import { policy } from './manifest'
import { actionSpecs, checkSchema } from './schema'

/** What the page says about an element and its ancestors (the marks). */
export interface Marks {
  readonly privateEntry?: boolean
  /** Inside `data-agent-hidden`: left out, as if not on the page. */
  readonly hidden: boolean
  /** The entry exposes only its identity. */
  readonly secret: boolean
  /** The text of the nearest `data-agent-confirm`: a step needs a person's yes. */
  readonly confirm: string | undefined
}

/**
 * The element facts the bridge needs, read from the parts the binding runtime bound. dom's
 * `createPageReader` is the one for a page; core reads no DOM.
 */
export interface PageReader {
  refresh(): void
  dispose(): void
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
  available?(el: Element): boolean
  control?(
    part: BoundPart,
  ): { element: Element; value: string; write(value: string): boolean } | undefined
  held(part: BoundPart): boolean
  /** Runs the part's declared `press` through the binding runtime. */
  press(part: BoundPart): void
  /** Resolves once the frameworks have rendered what a step changed. */
  settle(signal: AbortSignal): Promise<void>
}

export type AgentState = Record<string, unknown>

/** A rendered part with a role or an ARIA state, from its slot's `attrs`. */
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
  readonly choices?: readonly AgentChoice[]
  readonly name?: string
  readonly errors?: readonly string[]
  readonly person?: string
  /** The actions it takes now, from the agent manifest. */
  readonly actions: readonly string[]
  /** The parts a `press` step may name now. */
  readonly press: readonly string[]
  /** Its rendered parts with a role or an ARIA state, in its slots' order. */
  readonly parts: readonly AgentPart[]
  /** The list items `query` matched, when it matched none by the label. */
  readonly items?: readonly string[]
}

export interface AgentPage {
  readonly entries: AgentEntry[]
  readonly nextCursor?: string
  readonly truncated: boolean
}

export interface AgentQuery {
  readonly cursor?: string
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

export type AllowRequest = ToolAllowRequest

/** What `registerTools`' `allow` is asked: every step the browser's agent runs. */
export interface ToolAllowRequest {
  readonly ref: string
  readonly step: AgentStep
  /** The text of the nearest `data-agent-confirm`, when the component is inside one. */
  readonly text: string | undefined
}

/** A caller of `act` beside the agent's own `allow`: `registerTools`' for the browser's agent. */
export interface ActCaller {
  readonly allow?: (request: ToolAllowRequest) => boolean | Promise<boolean>
  readonly signal?: AbortSignal | undefined
}

export interface BridgeOptions {
  readonly reader: PageReader
  readonly allow: (request: AllowRequest) => boolean | Promise<boolean>
  /** How long a step may take, in milliseconds (default 30,000). */
  readonly timeout?: number | undefined
}

export interface Agent {
  snapshot(input?: Pick<AgentQuery, 'cursor'>): AgentPage
  query(query?: AgentQuery): AgentPage
  act(
    input: { readonly steps: readonly AgentStep[] },
    options?: { signal?: AbortSignal },
  ): Promise<AgentResult>
  /** Stops following the page. */
  destroy(): void
}

const LIMIT = 200
const bytes = (value: unknown) => new TextEncoder().encode(JSON.stringify(value)).length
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

function freeze(value: unknown) {
  if (!value || typeof value !== 'object') return
  for (const child of Object.values(value)) freeze(child)
  Object.freeze(value)
}

function waitForIdle(instance: AnyInstance, signal: AbortSignal) {
  return new Promise<void>((resolve) => {
    let stop: (() => void) | undefined
    const finish = () => {
      signal.removeEventListener('abort', finish)
      queueMicrotask(() => stop?.())
      resolve()
    }
    if (signal.aborted) return finish()
    signal.addEventListener('abort', finish)
    stop = instance.watch((tracker) => {
      if (!(instance.view(tracker).state as { pending?: unknown }).pending) finish()
    })
  })
}

const safeValue = (value: unknown) =>
  typeof value === 'string'
    ? pageText(value)
    : typeof value === 'boolean' ||
        (typeof value === 'number' && Number.isFinite(value)) ||
        value === null
      ? value
      : undefined

const lifetimes = new WeakMap<Agent, AbortSignal>()
export const lifetimeOf = (agent: Agent) => lifetimes.get(agent)!

export function createBridge({ reader, allow, timeout = 30_000 }: BridgeOptions): Agent {
  if (typeof allow !== 'function') throw new Error('createAgent requires allow')
  const lifetime = new AbortController()
  const running = new Map<AnyInstance, AbortController>()
  const live = new Set<AnyInstance>()
  const refs = new Map<AnyInstance, string>()
  let nextRef = 0
  const unwatch = watchInstances({
    kept: (instance) => live.add(instance),
    destroyed(instance) {
      running.get(instance)?.abort()
      live.delete(instance)
      refs.delete(instance)
    },
  })

  interface Found {
    readonly instance: AnyInstance
    readonly main: BoundPart
    readonly parts: BoundPart[]
    readonly marks: Marks
    readonly restricted: boolean
  }
  const found = (): Found[] => {
    if (lifetime.signal.aborted) return []
    reader.refresh()
    const bound = new Map<AnyInstance, BoundPart[]>()
    for (const part of realm.parts.keys()) {
      if (live.has(part.instance) && policy(part.instance.primitive.name)) {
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
      const main = parts.find((p) => reader.visible(p))
      if (!main) continue
      const marks = reader.marks(main)
      if (marks.hidden) {
        if (marks.privateEntry) all.push({ instance, main, parts: [], marks, restricted: true })
        continue
      }
      const publicParts = parts.filter((p) => {
        const m = reader.marks(p)
        return !m.hidden && !m.secret
      })
      const restricted = publicParts.length !== parts.length
      all.push({
        instance,
        main,
        parts: marks.secret ? [] : publicParts.filter(reader.visible),
        marks,
        restricted,
      })
    }
    all.sort((a, b) => reader.compare(a.main, b.main))
    for (const { instance } of all) {
      if (!refs.has(instance)) refs.set(instance, `c${(nextRef += 1)}`)
    }
    return all
  }

  const disabled = ({ main, restricted, instance }: Found) => {
    const options = instance.options as { disabled?: boolean; readOnly?: boolean }
    return restricted || options.disabled || options.readOnly || reader.held(main)
  }
  const actionsOf = (item: Found) =>
    disabled(item) ||
    (['switch', 'checkbox'].includes(item.instance.primitive.name) && item.main.slot !== 'root') ||
    (item.instance.primitive.name === 'popover' && item.main.slot !== 'trigger')
      ? []
      : actionSpecs(item.instance.primitive).filter((spec) => applicable(item, spec, reader))
  const pressed = new WeakMap<BoundPart, string>()
  let pressId = 0
  const pressName = (part: BoundPart) => {
    if (!['checkboxItem', 'radioItem'].includes(part.slot)) return part.slot
    if (!pressed.has(part)) pressed.set(part, part.slot + '-' + ++pressId)
    return pressed.get(part)!
  }
  const pressesOf = (item: Found) => {
    const slots: readonly string[] = policy(item.instance.primitive.name)?.press ?? []
    if (!slots.length || disabled(item)) return []
    return item.parts.filter(
      (part, i, parts) =>
        slots.includes(part.slot) &&
        part.instance.primitive.slots[part.slot].press.length > 0 &&
        !reader.held(part) &&
        (pressName(part) !== part.slot || parts.findIndex((p) => p.slot === part.slot) === i),
    )
  }
  const catalog = catalogs()
  const stateOf = (item: Found): AgentState => {
    const { instance, restricted } = item
    const state: AgentState = {}
    if (
      restricted ||
      [
        'image-cropper',
        'media-player',
        'file-upload',
        'voice-recorder',
        'camera-capture',
        'signature-pad',
      ].includes(instance.primitive.name)
    )
      return state
    const choices = catalog(item, reader)
    const keys = Object.keys(instance.primitive.options).filter(
      (k) => instance.primitive.options[k].controlled,
    )
    for (const spec of actionSpecs(instance.primitive)) if (spec.key) keys.push(spec.key)
    for (const key of new Set(keys)) {
      const raw = readKey(instance, key)
      if (choices && raw != null && ['value', 'expanded', 'selection', 'dismissed'].includes(key)) {
        if (Array.isArray(raw))
          state[key] = raw
            .slice(0, 100)
            .map((v) => choices.ids.get(v))
            .filter(Boolean)
        else if (choices.ids.has(raw)) state[key] = choices.ids.get(raw)
        continue
      }
      const value = safeValue(raw)
      if (value !== undefined) state[key] = value
      else if (
        Array.isArray(raw) &&
        [
          'slider',
          'calendar',
          'month-calendar',
          'year-calendar',
          'tags-input',
          'drill-down-menu',
          'json-tree-view',
        ].includes(instance.primitive.name)
      )
        state[key] = raw
          .slice(0, 100)
          .map(safeValue)
          .filter((v) => v !== undefined)
      else if (
        key === 'sort' &&
        raw &&
        typeof raw === 'object' &&
        'column' in raw &&
        'direction' in raw
      )
        state[key] = { column: safeValue(raw.column), direction: safeValue(raw.direction) }
      else if (
        (instance.primitive.name.includes('range') ||
          ['calendar-heatmap', 'scheduler'].includes(instance.primitive.name)) &&
        raw &&
        typeof raw === 'object' &&
        'start' in raw &&
        'end' in raw
      )
        state[key] = { start: safeValue(raw.start), end: safeValue(raw.end) }
    }
    return state
  }
  function* partsOf({ instance, parts, restricted }: Found): Generator<AgentPart> {
    if (restricted) return
    for (const { slot, props } of parts) {
      const { attrs } = instance.part(slot as never, props).evaluate(props)
      // Hidden from assistive technology, as from an agent: a hidden input, an arrow.
      if (attrs['aria-hidden'] === 'true') continue
      const aria: Record<string, string> = {}
      let some = false
      for (const name in attrs) {
        const value = attrs[name]
        if (value == null || !name.startsWith('aria-') || NOT_STATE.test(name)) continue
        if (safeValue(value) === undefined) continue
        aria[name.slice(5)] = pageText(String(value))
        some = true
      }
      const role = attrs.role
      if (typeof role === 'string') yield { slot, role: pageText(role), aria }
      else if (some) yield { slot, aria }
    }
  }

  const labelOf = (item: Found) => (item.marks.secret ? '' : pageText(reader.label(item.main)))
  const cursors = new Map<string, { key: string; ref: string; offset: number }>()
  let serial = 0
  function query({ text = '', within, kind, cursor }: AgentQuery = {}): AgentPage {
    const entries: AgentEntry[] = []
    const empty = { entries, truncated: false }
    if (
      [text, within, kind, cursor].some(
        (v) => v !== undefined && (typeof v !== 'string' || v.length > LIMIT),
      )
    )
      return empty
    const key = JSON.stringify([text, within, kind])
    const resume = cursor ? cursors.get(cursor) : undefined
    if (cursor !== undefined && resume?.key !== key) return empty
    const all = found()
    const outer =
      within === undefined ? undefined : all.find((item) => refs.get(item.instance) === within)
    if (within !== undefined && !outer) return empty
    const wanted = words(text)
    const start = resume ? all.findIndex((item) => refs.get(item.instance) === resume.ref) : 0
    if (start < 0) return empty
    let size = 100
    function more(ref: string, offset: number) {
      const nextCursor = 'p' + ++serial
      if (cursors.size >= 32) cursors.delete(cursors.keys().next().value!)
      cursors.set(nextCursor, { ref, key, offset })
      return { entries, nextCursor, truncated: true }
    }
    for (let index = start; index < all.length; index++) {
      const item = all[index]
      const name = item.marks.privateEntry ? 'private' : item.instance.primitive.name
      if (kind !== undefined && kind !== name) continue
      if (item === outer || (outer && !outer.parts.some((p) => reader.contains(p, item.main))))
        continue
      const label = labelOf(item)
      const errors: string[] = []
      let fieldName: string | undefined
      if (name === 'field' && !item.restricted) {
        const state = item.instance.state as any
        const options = item.instance.options as any
        const field = options.name ?? state.registeredName
        if (typeof field === 'string') fieldName = pageText(field)
        const external = field && options.form?.errors
        const messages =
          external && Object.hasOwn(external, field)
            ? [external[field]].flat()
            : (state.validityData?.errors ?? [])
        for (const message of [
          ...item.parts.filter((p) => p.slot === 'error').map((p) => reader.text(p)),
          ...messages,
        ]) {
          if (typeof message === 'string' && message && !errors.includes(pageText(message)))
            errors.push(pageText(message))
          if (errors.length === 2) break
        }
      }
      const options = item.restricted
        ? undefined
        : catalog(item, reader)?.choices.filter((c) => hasWords(c.label, wanted))
      const items =
        hasWords(label, wanted) ||
        (fieldName && hasWords(fieldName, wanted)) ||
        errors.some((t) => hasWords(t, wanted))
          ? undefined
          : item.parts
              .filter((p) => p.slot === 'item')
              .map((p) => pageText(reader.text(p)))
              .filter((t) => hasWords(t, wanted))
      if (items && !items.length && !options?.length) continue
      const ref = refs.get(item.instance)!
      const offset = index === start ? (resume?.offset ?? 0) : 0
      if (entries.length >= 25) return more(ref, offset)
      const press: string[] = []
      const parts: AgentPart[] = []
      const matched: string[] = []
      const choices: AgentChoice[] = []
      const entry = {
        ref,
        kind: name,
        label,
        ...(fieldName ? { name: fieldName } : {}),
        ...(errors.length ? { errors } : {}),
        state: stateOf(item),
        ...(item.marks.privateEntry
          ? { person: policy(item.instance.primitive.name)?.person }
          : !item.marks.secret && policy(name)?.person
            ? { person: policy(name)?.person }
            : {}),
        actions: actionsOf(item).map((a) => a.name),
        press,
        parts,
        ...(items ? { items: matched } : {}),
        ...(options?.length ? { choices } : {}),
      }
      if (bytes(entry) > 4000) entry.state = {}
      const base = bytes(entry) + 1
      if (size + base > 8192 && entries.length) return more(ref, offset)
      entries.push(entry)
      size += base
      let indexInEntry = 0
      function* details() {
        for (const p of pressesOf(item)) yield { press: pressName(p) }
        if (options) yield* options
        yield* partsOf(item)
        if (items) yield* items
      }
      for (const value of details()) {
        if (indexInEntry++ < offset) continue
        const count = bytes(value) + 1
        if (count > 4000) continue
        if (size + count > 8192) {
          if (entries.length > 1) {
            entries.pop()
            return more(ref, 0)
          }
          return more(ref, indexInEntry - 1)
        }
        size += count
        if (typeof value === 'string') matched.push(value)
        else if ('press' in value) press.push(value.press)
        else if ('key' in value) choices.push(value)
        else parts.push(value)
      }
    }
    return empty
  }
  const snapshot = (input?: Pick<AgentQuery, 'cursor'>) => query({ cursor: input?.cursor })

  function find(step: AgentStep) {
    const all = found()
    if (step.ref !== undefined) return all.filter((item) => refs.get(item.instance) === step.ref)
    const label = pageText(step.label ?? '').toLowerCase()
    if (!label) return []
    const matches = all.filter((item) => labelOf(item).toLowerCase() === label)
    return matches.filter(({ instance }) => {
      if (instance.primitive.name !== 'search-field-input') return true
      const { root } = instance.state as { root?: { instance: AnyInstance } }
      return !matches.some((item) => item.instance === root?.instance)
    })
  }
  async function runStep(
    input: AgentStep,
    signal: AbortSignal,
    caller?: ActCaller,
  ): Promise<AgentStepResult> {
    if (signal.aborted) return { ok: false, reason: 'Cancelled by the caller' }
    let copy: AgentStep
    try {
      copy = structuredClone(input)
    } catch {
      return { ok: false, reason: 'Invalid step' }
    }
    const step = copy
    if (
      !step ||
      typeof step !== 'object' ||
      (step.ref === undefined) === (step.label === undefined) ||
      Object.hasOwn(step, 'press') === Object.hasOwn(step, 'action') ||
      Object.keys(step).some(
        (k) => !['ref', 'label', ...('press' in step ? ['press'] : ['action', 'args'])].includes(k),
      ) ||
      [step.ref, step.label, 'press' in step ? step.press : step.action].some(
        (v) => v !== undefined && (typeof v !== 'string' || v.length > LIMIT),
      )
    )
      return { ok: false, reason: 'Invalid step' }
    const matches = find(step)
    const item = matches[0]
    if (!item)
      return { ok: false, reason: `Not found: ${step.ref ?? JSON.stringify(step.label ?? '')}` }
    if (matches.length > 1) {
      const both = matches.slice(0, 25).map((i) => refs.get(i.instance)!)
      return {
        ok: false,
        reason: `The label "${step.label}" names ${both.join(' and ')}`,
        refs: both,
      }
    }
    const ref = refs.get(item.instance)!
    const fail = (reason: string) => ({ ok: false as const, ref, reason })
    const { instance } = item
    if (item.marks.privateEntry) return fail('A person must complete private entry.')
    if (running.has(instance)) return fail('Busy')
    const name = instance.primitive.name
    const partOf = (candidate: Found) =>
      'press' in step
        ? pressesOf(candidate).find((p) => pressName(p) === step.press)
        : candidate.main
    const part = partOf(item)
    let key = name === 'popover' ? 'open' : ['switch', 'checkbox'].includes(name) ? 'checked' : ''
    let before = stateOf(item)[key]
    let plan: Exclude<ReturnType<typeof prepare>, string> | undefined
    let expected: unknown
    let run: () => unknown
    if ('press' in step) {
      if (!part)
        return fail(
          `${name} ${ref} has no part "${step.press}" to press now. Its parts: ${list(pressesOf(item).map(pressName))}`,
        )
      expected = step.press === 'close' ? false : !before
      run = () => reader.press(part)
    } else {
      const available = actionsOf(item)
      const spec = available.find((s) => s.name === step.action)
      if (!spec)
        return fail(
          `${name} ${ref} has no action "${step.action}" now. Its actions: ${list(available.map((s) => s.name))}`,
        )
      const args = step.args ?? {}
      const error = checkSchema(spec.args, args, 'args')
      if (error) return fail(spec.name + ': ' + pageText(error))
      try {
        const prepared = prepare(item, spec, args, reader, catalog)
        if (typeof prepared === 'string') return fail(pageText(prepared))
        plan = prepared
      } catch {
        return fail('Invalid or unavailable value')
      }
      if (!plan) return fail('Invalid or unavailable value')
      key = plan.key ?? ''
      expected = plan.next
      before = plan.before
      freeze(args)
      run = plan.execute
    }
    const text = reader.marks(part!).confirm ?? item.marks.confirm
    const label = labelOf(item)
    function current(after = false) {
      const targets = find(after ? { ref, action: '' } : step)
      const target = targets[0]
      if (
        after &&
        key === 'open' &&
        target?.instance === instance &&
        !target.restricted &&
        target.marks.confirm === item.marks.confirm
      )
        return target
      if (
        targets.length !== 1 ||
        target.instance !== instance ||
        refs.get(instance) !== ref ||
        target.main.el !== item.main.el ||
        disabled(target) ||
        target.marks.confirm !== item.marks.confirm ||
        (!after && labelOf(target) !== label)
      )
        return undefined
      if (!after || part!.slot !== 'close' || realm.parts.has(part!)) {
        const next = partOf(target)
        if (
          !next ||
          next.el !== part!.el ||
          (!after && next !== part) ||
          next.slot !== part!.slot ||
          (reader.marks(next).confirm ?? target.marks.confirm) !== text ||
          (!after && (plan ? !plan.valid(target) : stateOf(target)[key] !== before))
        )
          return undefined
      }
      return target
    }
    const controller = new AbortController()
    running.set(instance, controller)
    const stop = () => controller.abort()
    signal.addEventListener('abort', stop)
    let timedOut = false
    const timer = setTimeout(() => {
      timedOut = true
      stop()
    }, timeout)
    const cancelled = new Promise<false>((resolve) =>
      controller.signal.addEventListener('abort', () => resolve(false), { once: true }),
    )
    try {
      const request = Object.freeze({ ref, step: Object.freeze(step), text })
      for (const [by, check] of [
        ['allow', allow],
        ["registerTools' allow", caller?.allow],
      ] as const) {
        if (!check) continue
        const approved = await Promise.race([check(request), cancelled])
        if (timedOut) return fail(`No answer from ${by} in ${timeout} ms: ${text ?? ref}`)
        if (controller.signal.aborted) return fail('Cancelled by the caller')
        if (approved !== true) return fail(`Refused by ${by}: ${text ?? ref}`)
        if (!current()) return fail('Target changed')
      }
      if (plan?.load) {
        const loaded = await Promise.race([plan.load(controller.signal), cancelled])
        if (controller.signal.aborted)
          return fail(timedOut ? 'Timed out' : 'Cancelled by the caller')
        if (!loaded) return fail('No children loaded. Check the folder and try again.')
        if (!current()) return fail('Target changed')
      }
      const previous = realm.source
      realm.source = 'agent'
      let outcome: unknown
      try {
        outcome = run()
      } finally {
        realm.source = previous
      }
      if (outcome instanceof Promise) {
        outcome = await Promise.race([outcome, cancelled])
        if (controller.signal.aborted)
          return fail(timedOut ? 'Timed out' : 'Cancelled by the caller')
        if (!current(true)) return fail('Target changed')
      }
      if (outcome === false) return fail('Refused by the application')
      await waitForIdle(instance, controller.signal)
      if (controller.signal.aborted) return fail(timedOut ? 'Timed out' : 'Cancelled by the caller')
      if (!current(true)) return fail('Target changed')
      await reader.settle(controller.signal)
      if (controller.signal.aborted) return fail(timedOut ? 'Timed out' : 'Cancelled by the caller')
      const final = current(true)
      if (!final) return fail('Target changed')
      if (plan ? !plan.accepted() : key && stateOf(final)[key] !== expected)
        return fail('Refused by the application')
      return {
        ok: true,
        ref,
        changed: !key || same(expected, before) || bytes(expected) > 800 ? {} : { [key]: expected },
      }
    } catch {
      return fail('Refused by the application')
    } finally {
      clearTimeout(timer)
      signal.removeEventListener('abort', stop)
      running.delete(instance)
      stop()
    }
  }
  async function act(
    input: { readonly steps: readonly AgentStep[] },
    caller?: ActCaller,
  ): Promise<AgentResult> {
    const results: AgentStepResult[] = []
    if (!Array.isArray(input?.steps) || !input.steps.length || input.steps.length > 8)
      return { ok: false, steps: [{ ok: false, reason: 'Invalid steps' }] }
    const signal = caller?.signal
      ? AbortSignal.any([lifetime.signal, caller.signal])
      : lifetime.signal
    try {
      for (const step of structuredClone(input.steps)) {
        const result = await runStep(step, signal, caller)
        results.push(result)
        if (!result.ok) return { ok: false, steps: results }
      }
    } catch {
      results.push({ ok: false, reason: 'Invalid step' })
      return { ok: false, steps: results }
    }
    return { ok: true, steps: results }
  }
  const agent: Agent = {
    snapshot,
    query,
    act: (input, options) => act(input, options),
    destroy() {
      lifetime.abort()
      cursors.clear()
      reader.dispose()
      unwatch()
      live.clear()
      refs.clear()
    },
  }
  lifetimes.set(agent, lifetime.signal)
  callers.set(agent, act)
  return agent
}
