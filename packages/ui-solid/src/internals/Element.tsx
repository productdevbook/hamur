import {
  createEffect,
  createMemo,
  createRenderEffect,
  createSignal,
  isStatic,
  onCleanup,
  runWithOwner,
  untrack,
} from 'solid-js'
import type { JSX } from '@solidjs/web'
import {
  assign,
  DelegatedEvents,
  dispatchAsInteraction,
  dynamic,
  getNextElement,
  insert,
  isServer,
  runHydrationEvents,
} from '@solidjs/web'
import {
  ATTRIBUTE_NAMES,
  getStateAttributes,
  mergeClassNames,
  mergePropsN,
  styleToString,
} from '@hamur/ui-core'
import type { Props, PropsInput, StateAttributesMapping } from '@hamur/ui-core'
import { fromSolidName } from './props'
import { applyRefs } from './refs'
import type { RefCallback, RefInput } from './refs'

/** `render` as a part takes it: a component, or `(props, state) => JSX.Element` that spreads `props`. */
export type RenderProp<State> = (props: Props, state: State) => JSX.Element

/** What every part's props include (the rest of a part's own props are its own). */
export interface PartProps<State> {
  class?: string | undefined
  className?: ((state: State) => string | undefined) | undefined
  style?:
    | Record<string, unknown>
    | string
    | ((state: State) => Record<string, unknown> | string | undefined)
    | undefined
  ref?: RefInput<any>
  render?: RenderProp<State> | undefined
  children?: JSX.Element | ((state: State) => JSX.Element)
}

/** Marks where a consumer's attributes merge in `props`, for getters that must see them. Defaults to the end. */
export const ATTRS: unique symbol = Symbol('attrs')

// The names a part consumes itself; everything else on its props is a consumer's attribute.
const OWN = new Set(['class', 'className', 'style', 'ref', 'render', 'children'])

export interface ElementProps<State extends Record<string, any>> {
  /** The tag rendered unless `part.render` replaces it. */
  tag: string
  /** The part's live state (see `createState`). */
  state: State
  mapping?: StateAttributesMapping<State> | undefined
  /** The part's own props (`props` of the component): `render`, `class`, `className`, `style`, `ref`, `children` and attributes. */
  part: PartProps<State> & Record<string, any>
  /**
   * The neutral props inputs to merge, read in a memo so every signal they read tracks. `core`'s
   * rule: rightmost wins, except handlers (chained), `className` and `style`.
   */
  props?: (() => (PropsInput | typeof ATTRS)[]) | undefined
  /** Refs of the part's own element, called before the consumer's. */
  refs?: RefCallback<HTMLElement>[] | undefined
  /** Names of `part` the caller consumed (they are not attributes). */
  consumed?: readonly string[] | undefined
  /**
   * Applies the inline style a property at a time, as React does, rather than as one text that
   * Solid writes to `cssText` whenever it changes. For an element that the part's controllers (or
   * a consumer's `ref`) also write inline styles to, which a style text would wipe.
   */
  styleByProperty?: boolean | undefined
}

/** A style text (`a: 1; b: 2`) as an object of its declarations. */
function parseStyleText(text: string | undefined) {
  const out: Record<string, string> = {}
  if (!text) {
    return out
  }
  for (const declaration of text.split(';')) {
    const colon = declaration.indexOf(':')
    if (colon > 0) {
      out[declaration.slice(0, colon).trim()] = declaration.slice(colon + 1).trim()
    }
  }
  return out
}

/** A prop name's event (`onClickCapture` is `click` in the capture phase), or `null`. */
type HandlerName = { name: string; capture: boolean } | null
const handlerNames = new Map<string, HandlerName>()
function handlerName(key: string): HandlerName {
  let entry = handlerNames.get(key)
  if (entry === undefined) {
    const code = key.charCodeAt(2)
    if (key.length > 2 && key.startsWith('on') && code > 64 && code < 91) {
      const capture = key.length > 9 && key.endsWith('Capture')
      entry = { name: (capture ? key.slice(2, -7) : key.slice(2)).toLowerCase(), capture }
    } else {
      entry = null
    }
    handlerNames.set(key, entry)
  }
  return entry
}

// A function `render` is called as `(props, state)`; a component ignores the second argument.
const wrappers = new WeakMap<object, WeakMap<object, (props: Props) => JSX.Element>>()
function wrapRender<State extends object>(render: RenderProp<State>, state: State) {
  let byRender = wrappers.get(state)
  if (!byRender) {
    byRender = new WeakMap()
    wrappers.set(state, byRender)
  }
  let wrapped = byRender.get(render)
  if (!wrapped) {
    wrapped = (props) => render(props, state)
    byRender.set(render, wrapped)
  }
  return wrapped
}

/** What an element's merged props come to: its attributes and the handlers bound natively. */
interface Output {
  attributes: Props
  /** Whether a handler is bound natively (`handlers` below holds it). */
  hasNative: boolean
}

/** A key of `Handlers`: the event's name, with `!` in front for the capture phase. */
type Handlers = Record<string, ((event: Event) => void) | undefined>

/**
 * Computes a part's attributes from its props: the state's `data-*` attributes, the part's props
 * and the consumer's attributes merged with `core`'s `mergeProps`, then `className` and `style`
 * as functions of the live state, all in Solid's names. The handlers that are bound natively are
 * written to `handlers` (every entry of a previous run is reset first) instead.
 */
function computeOutput<State extends Record<string, any>>(
  props: ElementProps<State>,
  handlers: Handlers,
  bindsBubble: boolean,
): Output {
  const { part, state, mapping } = props
  const consumed = props.consumed
  // The consumer's attributes: what is on `part` that neither the part nor its caller consumes.
  const attributes: Props = {}
  for (const key of Object.keys(part)) {
    if (!OWN.has(key) && (consumed === undefined || !consumed.includes(key))) {
      attributes[fromSolidName(key)] = part[key]
    }
  }
  const inputs = props.props?.()
  const list: PropsInput[] = [getStateAttributes(state, mapping)]
  let sawAttributes = false
  if (inputs !== undefined) {
    for (const input of inputs) {
      if (input === ATTRS) {
        sawAttributes = true
        list.push(attributes)
      } else {
        list.push(input)
      }
    }
  }
  if (!sawAttributes) {
    list.push(attributes)
  }
  const merged = mergePropsN(list)

  const fromState = typeof part.className === 'function' ? part.className(state) : undefined
  const className = part.class
    ? fromState
      ? `${part.class} ${fromState}`
      : part.class
    : fromState || undefined
  const style = typeof part.style === 'function' ? part.style(state) : part.style
  // `merged.style` (an object from `core`, or text) as text; the consumer's style follows it.
  const ownStyle = merged.style
  let styleText: string | undefined =
    ownStyle && typeof ownStyle === 'object' ? styleToString(ownStyle) || undefined : ownStyle
  const consumerStyle =
    style && typeof style === 'object'
      ? styleToString(style as Record<string, unknown>)
      : typeof style === 'string'
        ? style
        : ''
  if (consumerStyle) {
    styleText = styleText ? `${styleText} ${consumerStyle}` : consumerStyle
  }
  // `class` among the merged props (rare: `core` writes `className`) is Solid's name already;
  // the later of the two wins, as when each is mapped to `class` in turn.
  let ownClass = merged.className
  if ('class' in merged) {
    for (const key in merged) {
      if (key === 'class' || key === 'className') {
        ownClass = merged[key]
      }
    }
  }
  const mergedClass = mergeClassNames(ownClass, className)
  // An object, which Solid applies a property at a time (only what changed); an empty one
  // removes what it applied before and leaves the rest of the inline style.
  const finalStyle = props.styleByProperty && !isServer ? parseStyleText(styleText) : styleText

  // One pass from `core`'s names to Solid's (`toSolidProps`), into a new object: deleting keys
  // turns an object into a slow dictionary for the spread that walks it. `class` and `style`
  // keep their place.
  const out: Props = {}
  // Upstream's defaults for its own tag (`renderTag`), which the merged props override.
  if (!part.render) {
    if (props.tag === 'button') {
      out.type = 'button'
    } else if (props.tag === 'img') {
      out.alt = ''
    }
  }
  for (const key in handlers) {
    handlers[key] = undefined
  }
  let hasNative = false
  // Solid's delegation skips the handlers of a `disabled` element; React skips only its mouse
  // and click handlers. A disabled button's `pointerdown` handler cancels the press, which keeps
  // focus where it was, so pointer and touch handlers of a disabled element are bound natively.
  const disabled = Boolean(merged.disabled)
  let hasClass = false
  for (const neutral in merged) {
    const value = merged[neutral]
    if (neutral === 'className' || neutral === 'class') {
      if (mergedClass) {
        out.class = mergedClass
      }
      hasClass = true
      continue
    }
    if (neutral === 'style') {
      if (finalStyle) {
        out.style = finalStyle
      }
      continue
    }
    const key = neutral === 'onDoubleClick' ? 'onDblClick' : neutral
    const handler = handlerName(key)
    if (handler === null) {
      if (typeof value === 'boolean' && (key.startsWith('aria-') || key.startsWith('data-'))) {
        // Solid writes `true` as an empty attribute and removes `false`.
        out[key] = String(value)
      } else {
        const name = ATTRIBUTE_NAMES[key]
        // A leading `^` marks the attribute rather than the property (`defaultValue`).
        out[name === undefined ? key : name.charCodeAt(0) === 94 ? name.slice(1) : name] = value
      }
    } else if (handler.capture) {
      // Solid has no capture-phase handlers (`onClickCapture`): they are bound natively.
      if (typeof value === 'function') {
        handlers[`!${handler.name}`] = value
        hasNative = true
      }
    } else if (
      bindsBubble &&
      typeof value === 'function' &&
      (!DelegatedEvents.has(handler.name) || (disabled && /^(pointer|touch)/.test(handler.name)))
    ) {
      handlers[handler.name] = value as (event: Event) => void
      hasNative = true
    } else {
      out[key] = value
    }
  }
  if (mergedClass && !hasClass) {
    out.class = mergedClass
  }
  if (finalStyle && !('style' in merged)) {
    out.style = finalStyle
  }
  if (isServer) {
    toServerAttributes(out)
  }
  return { attributes: out, hasNative }
}

/**
 * Binds the handlers of `handlers` to `target`: one listener per event and phase, bound once, that
 * calls the latest handler. The spread removes and adds a listener again whenever it re-runs, and
 * a listener added while its event is dispatching does not hear it: a hover open commits
 * synchronously inside `mouseenter`, which would drop the part's other `mouseenter` handlers for
 * that event. `bound` holds the removers of what is bound. The capture-phase handlers are bound
 * after the part's refs (`withCapture`), the others before them, as the spread binds its own.
 */
function bindHandlers(
  target: HTMLElement,
  handlers: Handlers,
  bound: Map<string, () => void>,
  withCapture: boolean,
) {
  for (const key in handlers) {
    if (handlers[key] === undefined || bound.has(key)) {
      continue
    }
    if (key.charCodeAt(0) === 33) {
      if (!withCapture) {
        continue
      }
      // Capture phase, called as `addEventListener` would call the handler itself.
      const name = key.slice(1)
      const listener = (event: Event) => handlers[key]?.call(target, event)
      target.addEventListener(name, listener, true)
      bound.set(key, () => target.removeEventListener(name, listener, true))
    } else {
      const listener = (event: Event) =>
        dispatchAsInteraction(event, () => handlers[key]?.call(target, event))
      target.addEventListener(key, listener)
      bound.set(key, () => target.removeEventListener(key, listener))
    }
  }
}

function unbindHandlers(bound: Map<string, () => void>) {
  for (const remove of bound.values()) {
    remove()
  }
  bound.clear()
}

// What `@solidjs/web`'s own spread effect passes.
const RENDER_EFFECT = { sync: true, transparent: true } as const

// The tags the direct path creates: HTML elements that `@solidjs/web` creates with
// `document.createElement` and spreads without a link claim (`a` and `form` take part in one).
const DIRECT_TAGS = new Set([
  'button',
  'div',
  'fieldset',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'img',
  'input',
  'label',
  'li',
  'nav',
  'ol',
  'output',
  'p',
  'section',
  'span',
  'ul',
])

/**
 * The part element of 02-adapters (Solid): merges the state's `data-*` attributes, the part's
 * props and the consumer's attributes with `core`'s `mergeProps`; resolves `className` and
 * `style` as functions of the live state; composes the refs; calls a function child with the
 * state. A fixed tag is created directly with one render effect; a `render` or a changing tag
 * goes through `dynamic` over `render ?? tag`.
 */
export function Element<State extends Record<string, any>>(props: ElementProps<State>) {
  // When neither `tag` nor `render` can change (literals, or no `render` on props whose keys are
  // fixed), the element is created without the three computations a reactive `dynamic` keeps.
  // The server answers `isStatic` from the same props and creates no owner either, so the
  // hydration keys agree.
  const fixed =
    isStatic(props, 'tag') &&
    isStatic(props, 'part') &&
    untrack(() => isStatic(props.part, 'render'))
  // `is` and `xmlns` choose how the element is created, which the direct path does before it
  // reads the attributes.
  const direct =
    fixed &&
    untrack(
      () =>
        !props.part.render &&
        DIRECT_TAGS.has(props.tag) &&
        !('is' in props.part) &&
        !('xmlns' in props.part),
    )

  // Read in a memo of its own, as `children()` does: a JSX children getter creates its nodes on
  // every read, so reading it in `content` would create them again whenever a function child
  // (called with the live state below) re-runs. The memo still follows a getter that reads a
  // signal, such as `{arg.payload}`.
  const children = createMemo(() => props.part.children)
  const content = () => {
    const value = children()
    return typeof value === 'function'
      ? (value as (state: State) => JSX.Element)(props.state)
      : value
  }

  // The handlers bound natively (see `computeOutput`), and the removers of their listeners.
  const handlers: Handlers = {}
  const bound = new Map<string, () => void>()

  // One stable callback per part: Solid calls it for each element the part creates, and the
  // consumer's `ref` is read when it runs.
  const applyPartRefs = (target: HTMLElement | null) => {
    for (const internal of props.refs ?? []) {
      internal(target)
    }
    applyRefs(
      untrack(() => props.part.ref),
      target,
    )
  }

  if (direct) {
    if (isServer) {
      // The server's twin of the direct path, with no owner that takes a hydration id either: the
      // attributes as one plain object (a merged view over a getter, as JSX spreads it, takes one).
      const Tag = dynamic(() => props.tag, { static: true }) as (props: Props) => JSX.Element
      const attributes = computeOutput(props, handlers, true).attributes
      return Tag(Object.defineProperty(attributes, 'children', { enumerable: true, get: content }))
    }
    return createDirect(props, handlers, bound, applyPartRefs, content)
  }

  const source = () => {
    const render = props.part.render
    return render ? wrapRender(render, props.state) : props.tag
  }
  const Tag = dynamic(source, { static: fixed })

  // A `render` element keeps its bubble-phase handlers in its props: it may not hand the element
  // to the part's `ref` (an image wrapper keeping its ref), and then only its own spread can bind
  // them.
  const output = createMemo(() => computeOutput(props, handlers, !props.part.render))

  let boundTarget: HTMLElement | null = null
  const bindTo = (target: HTMLElement | null, withCapture: boolean) => {
    if (target !== boundTarget) {
      unbindHandlers(bound)
      boundTarget = target
    }
    if (target) {
      bindHandlers(target, handlers, bound, withCapture)
    }
  }
  onCleanup(() => bindTo(null, true))

  // `ref` runs where the element is created, which is an owned scope when `render` is called by
  // a part rendered inside another component's render.
  const [element, setElement] = createSignal<HTMLElement | null>(null, { ownedWrite: true })
  // The capture-phase handlers, and the handlers that a later update adds (the element's first
  // bubble-phase ones are bound by `ref`).
  createEffect(
    () => [element(), output()] as const,
    ([target]) => bindTo(target, true),
  )

  const ref = (target: HTMLElement | null) => {
    // Bound when the element is created, as the spread binds its own listeners.
    untrack(output)
    bindTo(target, false)
    applyPartRefs(target)
    setElement(() => target)
  }

  return (
    <Tag {...output().attributes} ref={ref}>
      {content()}
    </Tag>
  )
}

/**
 * The direct path: what `dynamic` with a static tag and `@solidjs/web`'s `spread` do, in one
 * render effect that computes the attributes and applies them, without the memo, the merged view
 * and the effect the general path keeps per element. The element is created (or claimed while
 * hydrating) in the part's body, where `dynamic` creates it, so the hydration key is the same;
 * then, as the spread does, the refs run, the attributes are applied and the children inserted.
 */
function createDirect<State extends Record<string, any>>(
  props: ElementProps<State>,
  handlers: Handlers,
  bound: Map<string, () => void>,
  applyPartRefs: (target: HTMLElement) => void,
  content: () => JSX.Element,
): JSX.Element {
  const tag = props.tag
  const element = getNextElement(() => document.createElement(tag)) as HTMLElement
  const applied: Props = {}
  let created = false
  createRenderEffect(
    () => computeOutput(props, handlers, true),
    ({ attributes, hasNative }) => {
      if (!created) {
        created = true
        // As the spread binds the listeners the element starts with: before its `ref`.
        if (hasNative) {
          bindHandlers(element, handlers, bound, false)
        }
        runWithOwner(null, () => applyPartRefs(element))
      }
      assign(element, attributes, true, applied, true)
      if (hasNative) {
        bindHandlers(element, handlers, bound, true)
      }
    },
    RENDER_EFFECT,
  )
  onCleanup(() => unbindHandlers(bound))
  insert(element, content)
  runHydrationEvents()
  return element as unknown as JSX.Element
}

/**
 * The server renders no `prop:` property. A part sets a control's initial text with
 * `prop:defaultValue` (so a later spread never resets what the user typed); in the browser that
 * property is reflected by the `value` attribute, which is what the server writes instead, so the
 * markup is the same before and after the hydration.
 */
function toServerAttributes(merged: Props) {
  if ('prop:defaultValue' in merged) {
    const value = merged['prop:defaultValue']
    delete merged['prop:defaultValue']
    if (merged.value === undefined && value !== undefined && value !== null) {
      merged.value = value
    }
  }
}
