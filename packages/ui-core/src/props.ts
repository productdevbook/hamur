/** Framework-neutral props: React-style names, consumed by adapters. */
export type Props = Record<string, any>
export type PropsInput = Props | ((props: Props) => Props) | undefined

export type StateAttributesMapping<State> = {
  [K in keyof State]?: (value: State[K]) => Record<string, string> | null
}

const isHandler = (key: string, value: unknown) => {
  const code = key.charCodeAt(2)
  return (
    key.charCodeAt(0) === 111 &&
    key.charCodeAt(1) === 110 &&
    code >= 65 &&
    code <= 90 &&
    (typeof value === 'function' || value === undefined)
  )
}

// React passes synthetic events; other frameworks pass native ones.
function isEvent(value: any) {
  return (
    value != null &&
    typeof value === 'object' &&
    ('nativeEvent' in value || typeof value.preventDefault === 'function')
  )
}

export function makeEventPreventable(event: any) {
  event.preventBaseUIHandler = () => {
    event.baseUIHandlerPrevented = true
  }
  return event
}

/**
 * What a merged handler does to its first argument before it runs: an event becomes preventable.
 * A handler that calls this first behaves as one `mergeProps` wrapped, without the wrapper.
 */
export function prepareEvent(value: unknown) {
  if (isEvent(value)) {
    makeEventPreventable(value)
  }
}

function wrap(handler: Function | undefined) {
  if (!handler) {
    return handler
  }
  return (...args: unknown[]) => {
    if (isEvent(args[0])) {
      makeEventPreventable(args[0])
    }
    return handler(...args)
  }
}

function chain(ours: Function | undefined, theirs: Function | undefined) {
  if (!theirs) {
    return ours
  }
  if (!ours) {
    return wrap(theirs)
  }
  return (...args: any[]) => {
    const event = isEvent(args[0]) ? makeEventPreventable(args[0]) : undefined
    const result = theirs(...args)
    if (!event?.baseUIHandlerPrevented) {
      ours(...args)
    }
    return result
  }
}

export function mergeClassNames(ours: string | undefined, theirs: string | undefined) {
  if (theirs) {
    return ours ? `${theirs} ${ours}` : theirs
  }
  return ours
}

/**
 * Merges `input` into `merged`, props the caller owns, as one step of `mergePropsN`: a function
 * input receives them and returns the result. Keys in `skip` are left out of an object input.
 */
export function mergePropsInto(
  merged: Props,
  input: PropsInput,
  skip?: (key: string) => boolean,
): Props {
  if (typeof input === 'function') {
    return input(merged)
  }
  return input ? mergeInto(merged, input, skip) : merged
}

function mergeInto(merged: Props, input: Props, skip?: (key: string) => boolean) {
  for (const key in input) {
    if (skip !== undefined && skip(key)) {
      continue
    }
    const value = input[key]
    if (key === 'style') {
      merged.style = mergeObjects(merged.style, value)
    } else if (key === 'className') {
      merged.className = mergeClassNames(merged.className, value)
    } else if (isHandler(key, value)) {
      merged[key] = chain(merged[key], value)
    } else {
      merged[key] = value
    }
  }
  return merged
}

function mergeObjects(a: Props | undefined, b: Props | undefined) {
  if (a && !b) {
    return a
  }
  if (!a && b) {
    return b
  }
  return a || b ? { ...a, ...b } : undefined
}

function createInitialProps(input: PropsInput) {
  if (typeof input === 'function') {
    return { ...input({}) }
  }
  const copied: Props = { ...input }
  for (const key in copied) {
    if (isHandler(key, copied[key])) {
      copied[key] = wrap(copied[key])
    }
  }
  return copied
}

/** Rightmost wins, except handlers (chained right-to-left), `className` and `style`. */
export function mergePropsN(inputs: PropsInput[]): Props {
  if (inputs.length === 0) {
    return {}
  }
  let merged = createInitialProps(inputs[0])
  for (let i = 1; i < inputs.length; i += 1) {
    const input = inputs[i]
    if (typeof input === 'function') {
      merged = input(merged)
    } else if (input) {
      merged = mergeInto(merged, input)
    }
  }
  return merged
}

export function mergeProps(...inputs: PropsInput[]): Props {
  return mergePropsN(inputs)
}

export function getStateAttributes<State extends Record<string, any>>(
  state: State,
  mapping?: StateAttributesMapping<State>,
) {
  const props: Record<string, string> = {}
  for (const key of Object.keys(state) as (keyof State & string)[]) {
    const value = state[key]
    if (mapping?.hasOwnProperty(key)) {
      const custom = mapping[key]!(value)
      if (custom != null) {
        Object.assign(props, custom)
      }
    } else if (value === true) {
      props[dataAttributeName(key)] = ''
    } else if (value) {
      props[dataAttributeName(key)] = String(value)
    }
  }
  return props
}

// The `data-*` name of each state key. The keys are the parts' state fields, a small fixed set
// that every item of a popup asks for again, so each name is built once.
const DATA_ATTRIBUTE_NAMES = new Map<string, string>()

function dataAttributeName(key: string) {
  let name = DATA_ATTRIBUTE_NAMES.get(key)
  if (name === undefined) {
    name = `data-${key.toLowerCase()}`
    DATA_ATTRIBUTE_NAMES.set(key, name)
  }
  return name
}

/** Neutral prop names whose HTML attribute differs. A leading `^` marks an attribute, not a property. */
export const ATTRIBUTE_NAMES: Record<string, string> = {
  tabIndex: 'tabindex',
  htmlFor: 'for',
  readOnly: 'readonly',
  noValidate: 'novalidate',
  autoFocus: 'autofocus',
  // The attribute, not the property, so it stays uncontrolled like a native `defaultValue`.
  defaultValue: '^value',
}

/** Multi-word event names (the part after `on`), which adapters cannot derive by case alone. */
export const EVENT_NAMES = [
  'KeyDown',
  'KeyUp',
  'KeyPress',
  'MouseDown',
  'MouseUp',
  'MouseMove',
  'MouseEnter',
  'MouseLeave',
  'MouseOver',
  'MouseOut',
  'PointerDown',
  'PointerUp',
  'PointerMove',
  'PointerEnter',
  'PointerLeave',
  'PointerCancel',
  'TouchStart',
  'TouchEnd',
  'TouchMove',
  'ContextMenu',
  'DoubleClick',
] as const

const UNITLESS = new Set([
  'opacity',
  'zIndex',
  'flex',
  'flexGrow',
  'flexShrink',
  'order',
  'lineHeight',
  'fontWeight',
  'zoom',
])

/** Serializes a style object (camelCase keys, numbers as `px`) for frameworks that take a string. */
export function styleToString(style: Record<string, unknown>) {
  const declarations: string[] = []
  for (const key of Object.keys(style)) {
    const value = style[key]
    if (value == null || value === false || value === '') {
      continue
    }
    const name = key.startsWith('--')
      ? key
      : key.replace(/[A-Z]/g, (char) => `-${char.toLowerCase()}`)
    const text =
      typeof value === 'number' && value !== 0 && !key.startsWith('--') && !UNITLESS.has(key)
        ? `${value}px`
        : value
    declarations.push(`${name}: ${text};`)
  }
  return declarations.join(' ')
}

/**
 * Parses a style attribute's text into an object keyed by the declarations' own names, for
 * frameworks that write a string through `cssText`, which would remove the properties the runtime
 * sets on the element itself.
 */
export function parseStyleText(text: string) {
  const style: Record<string, string> = {}
  for (const declaration of text.split(/;(?![^(]*\))/)) {
    const colon = declaration.indexOf(':')
    if (colon > 0) style[declaration.slice(0, colon).trim()] = declaration.slice(colon + 1).trim()
  }
  return style
}

/** A style attribute's text as a style object: `background-color` is `backgroundColor`. */
export function parseStyleObject(text: string) {
  const style: Record<string, string> = {}
  for (const [name, value] of Object.entries(parseStyleText(text))) {
    const key = name.startsWith('--') ? name : name.replace(/-([a-z])/g, (_, c) => c.toUpperCase())
    style[key] = value
  }
  return style
}

/** The handler for an event type among props named as React's (`onKeyDown` for `keydown`). */
export function handlerOf(props: Props, type: string): ((event: any) => void) | undefined {
  const name = type === 'dblclick' ? 'ondoubleclick' : `on${type}`
  for (const key in props) {
    if (key.length === name.length && key.toLowerCase() === name) {
      return typeof props[key] === 'function' ? props[key] : undefined
    }
  }
  return undefined
}
