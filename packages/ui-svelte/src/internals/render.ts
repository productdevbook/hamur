import { ATTRIBUTE_NAMES, EVENT_NAMES, styleToString } from '@hamur/ui-core'
import type { Props } from '@hamur/ui-core'

/** Marks where user attributes merge in a `props` array. Defaults to the end. */
export const ATTRS: unique symbol = Symbol('attrs')

// `onKeyDown` -> `onkeydown`, the only spelling Svelte reads. Built from the same list as Vue.
const NEUTRAL_EVENTS = new Map<string, string>()
for (const name of EVENT_NAMES) {
  NEUTRAL_EVENTS.set(`on${name.toLowerCase()}`, `on${name}`)
}

const HTML_ATTRIBUTES = new Map(Object.entries(ATTRIBUTE_NAMES))
const NEUTRAL_ATTRIBUTES = new Map<string, string>()
for (const [neutral, html] of HTML_ATTRIBUTES) {
  if (html[0] !== '^') {
    NEUTRAL_ATTRIBUTES.set(html, neutral)
  }
}

// `onKeyDown`-style names: `on` followed by an upper-case letter.
function isNeutralEvent(key: string) {
  const code = key.charCodeAt(2)
  return key.charCodeAt(0) === 111 && key.charCodeAt(1) === 110 && code >= 65 && code <= 90
}

/**
 * Writes neutral (React-style) props into `target` under the attribute names Svelte spreads onto
 * an element. `style` is returned as text, and also written to `target` when `keepStyle` is set.
 */
export function assignSvelteProps(target: Props, props: Props, keepStyle = false): unknown {
  let style: unknown
  for (const key in props) {
    const value = props[key]
    if (key === 'className') {
      target.class = value
    } else if (key === 'style') {
      style = styleToText(value)
      if (keepStyle) {
        target.style = style
      }
    } else if (isNeutralEvent(key)) {
      target[key.toLowerCase()] = value
    } else if (key === 'defaultValue') {
      // Svelte writes `defaultValue` to the element's `defaultValue` property, which leaves an
      // edited value alone like React. Writing it as `value` would overwrite the user's text.
      // An empty default would be written as the string "undefined".
      if (value != null) {
        target.defaultValue = value
      }
    } else {
      const html = HTML_ATTRIBUTES.get(key)
      target[html ?? key] = value
    }
  }
  return style
}

/** The text of a `style` value: an object becomes declarations, a string stays. */
export function styleToText(style: unknown): unknown {
  return typeof style === 'object' && style !== null
    ? styleToString(style as Record<string, unknown>)
    : style
}

/** Converts neutral (React-style) props to the attribute names Svelte spreads onto an element. */
export function toSvelteProps(props: Props): Props {
  const out: Props = {}
  assignSvelteProps(out, props, true)
  return out
}

/** Converts user attributes to neutral names so they merge with ours and handlers chain. */
export function fromSvelteAttrs(attrs: Props): Props {
  const out: Props = {}
  for (const key of Object.keys(attrs)) {
    assignNeutralAttr(out, key, attrs[key])
  }
  return out
}

/** Writes one user attribute into `target` under its neutral name (see `fromSvelteAttrs`). */
export function assignNeutralAttr(target: Props, key: string, value: unknown) {
  if (/^on[a-z]/.test(key)) {
    const capture = key.endsWith('capture')
    const name = capture ? key.slice(0, -7) : key
    const neutral = NEUTRAL_EVENTS.get(name) ?? `on${name[2].toUpperCase()}${name.slice(3)}`
    target[capture ? `${neutral}Capture` : neutral] = value
  } else {
    target[NEUTRAL_ATTRIBUTES.get(key) ?? key] = value
  }
}

/** Svelte accepts `class` as a string, array or object (clsx); Base UI merges strings. */
export function toClassString(value: unknown): string | undefined {
  if (!value) {
    return undefined
  }
  if (typeof value === 'string') {
    return value
  }
  if (Array.isArray(value)) {
    return value.map(toClassString).filter(Boolean).join(' ') || undefined
  }
  if (typeof value === 'object') {
    return (
      Object.keys(value)
        .filter((key) => (value as Record<string, unknown>)[key])
        .join(' ') || undefined
    )
  }
  return String(value)
}
