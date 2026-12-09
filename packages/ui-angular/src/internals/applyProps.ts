import { ATTRIBUTE_NAMES } from '@hamur/ui-core'
import type { Props } from '@hamur/ui-core'
import { writeClassAndStyle } from '@hamur/ui-dom/primitive/attributes'

/** What `applyProps` wrote to an element, so the next call can remove what is no longer set. */
export interface AppliedProps {
  attributes: Set<string>
  classes: Set<string>
  styles: Map<string, string>
  handlers: Map<string, (event: Event) => void>
  listeners: Map<string, (event: Event) => void>
}

export function createAppliedProps(): AppliedProps {
  return {
    attributes: new Set(),
    classes: new Set(),
    styles: new Map(),
    handlers: new Map(),
    listeners: new Map(),
  }
}

/** Input types whose `value` property is the `value` attribute. */
const ATTRIBUTE_VALUE_TYPES = new Set([
  'checkbox',
  'radio',
  'hidden',
  'submit',
  'reset',
  'button',
  'image',
])

/** The inputs `applyProps` has written once. */
const initialized = new WeakSet<Element>()

/** DOM properties: the attribute is only the default value. */
const PROPERTIES = new Set(['checked', 'value', 'selected', 'indeterminate'])

export const BOOLEAN_ATTRIBUTES = new Set([
  'disabled',
  'required',
  'readonly',
  'novalidate',
  'autofocus',
  'multiple',
  'hidden',
  'formnovalidate',
  'open',
])

const EVENT_TYPES: Record<string, string> = { onDoubleClick: 'dblclick' }

const UNITLESS = new Set(['opacity', 'zIndex', 'flex', 'flexGrow', 'flexShrink', 'order', 'zoom'])

export function getEventType(propName: string) {
  const base = propName.replace(/Capture$/, '')
  return EVENT_TYPES[base] ?? base.slice(2).toLowerCase()
}

/** The key a handler is stored under: the event type, and `:capture` for a capture handler (`onPointerDownCapture`). */
function handlerKey(propName: string) {
  return propName.endsWith('Capture') ? `${getEventType(propName)}:capture` : getEventType(propName)
}

function isHandlerName(name: string) {
  return /^on[A-Z]/.test(name)
}

export function toCssName(name: string) {
  return name.startsWith('--') ? name : name.replace(/[A-Z]/g, (char) => `-${char.toLowerCase()}`)
}

export function toCssValue(name: string, value: unknown) {
  return typeof value === 'number' && value !== 0 && !name.startsWith('--') && !UNITLESS.has(name)
    ? `${value}px`
    : String(value)
}

function setAttribute(element: Element, name: string, value: unknown) {
  if (value === undefined || value === null) {
    element.removeAttribute(name)
    return
  }
  if (/^(aria-|data-)/.test(name) || name === 'draggable' || name === 'spellcheck') {
    writeAttribute(element, name, String(value))
    return
  }
  if (BOOLEAN_ATTRIBUTES.has(name) || typeof value === 'boolean') {
    if (value) {
      writeAttribute(element, name, '')
    } else {
      element.removeAttribute(name)
    }
    return
  }
  writeAttribute(element, name, String(value))
}

/** Writes an attribute only when its value changes: an equal write still queues a mutation. */
function writeAttribute(element: Element, name: string, value: string) {
  if (element.getAttribute(name) !== value) {
    element.setAttribute(name, value)
  }
}

function writeProperty(element: HTMLElement, key: string, value: unknown, first: boolean) {
  if (key === 'defaultValue') {
    if (value !== undefined && (element as HTMLInputElement).defaultValue !== String(value)) {
      if ('defaultValue' in element) {
        ;(element as HTMLInputElement).defaultValue = String(value)
      } else {
        // The server's DOM (domino) has no `defaultValue`; the attribute is what it renders.
        element.setAttribute('value', String(value))
      }
    }
    return true
  }
  if (PROPERTIES.has(key)) {
    const target = element as unknown as Record<string, unknown>
    const next = key === 'value' ? (value == null ? '' : String(value)) : Boolean(value)
    // The `value` of these inputs is the attribute (its "default" and "default/on" modes); the
    // server's DOM (domino) does not reflect it, so it is written as the attribute.
    if (
      key === 'value' &&
      element.tagName === 'INPUT' &&
      ATTRIBUTE_VALUE_TYPES.has((element as HTMLInputElement).type)
    ) {
      if (element.getAttribute('value') !== next) {
        element.setAttribute('value', next as string)
      }
      return true
    }
    // Like React, an input's first `checked` or `value` is also its attribute (`defaultChecked`,
    // `defaultValue`): the server renders the attribute, and the client then has it too.
    if (element.tagName === 'INPUT' && first) {
      if (key === 'checked' && next && !target.defaultChecked) {
        target.defaultChecked = true
      } else if (key === 'value' && next !== '' && target.defaultValue !== next) {
        target.defaultValue = next
      }
    }
    if (target[key] !== next) {
      target[key] = next
    }
    return true
  }
  return false
}

/**
 * Writes neutral props (React names, as produced by `@hamur/ui-core`) onto an element:
 * attributes, a few properties, `className`, `style`, and one stable listener per event type.
 * The element's other classes, style properties and attributes are never touched.
 *
 * `skip` lists attribute names the caller does not want written (they belong to the consumer).
 */
function apply(
  element: HTMLElement,
  props: Props,
  applied: AppliedProps,
  skip: ((name: string) => boolean) | undefined,
  properties: typeof writeProperty | undefined,
) {
  const attributes = new Set<string>()
  const handlers = new Map<string, (event: Event) => void>()

  for (const key of Object.keys(props)) {
    const value = props[key]
    if (
      key === 'children' ||
      key === 'ref' ||
      key === 'key' ||
      key === 'style' ||
      key === 'className'
    ) {
      continue
    }
    if (isHandlerName(key)) {
      if (typeof value === 'function') {
        handlers.set(handlerKey(key), value)
      }
      continue
    }
    if (properties?.(element, key, value, !initialized.has(element))) {
      continue
    }
    const name = ATTRIBUTE_NAMES[key] ?? key
    if (skip?.(name)) {
      continue
    }
    attributes.add(name)
    setAttribute(element, name, value)
  }
  initialized.add(element)
  for (const name of applied.attributes) {
    if (!attributes.has(name)) {
      element.removeAttribute(name)
    }
  }
  applied.attributes = attributes

  // className
  const classes = new Set<string>(
    typeof props.className === 'string' ? props.className.split(/\s+/).filter(Boolean) : [],
  )
  const previous = [...applied.classes]
  const next = [...classes]
  const reordered =
    previous.length !== next.length || previous.some((name, index) => name !== next[index])
  for (const name of previous) {
    if (reordered || !classes.has(name)) {
      element.classList.remove(name)
    }
  }
  for (const name of next) {
    element.classList.add(name)
  }
  applied.classes = classes

  // style
  // Like React's style diffing, a property is written only when its value changed since the last
  // pass: a part may set the same property imperatively (Drawer swipe movement) and keeps it until
  // the declared value changes.
  const styles = new Map<string, string>()
  const style = (props.style ?? {}) as Record<string, unknown>
  for (const key of Object.keys(style)) {
    const value = style[key]
    if (value == null || value === false || value === '') {
      continue
    }
    const name = toCssName(key)
    const cssValue = toCssValue(key, value)
    styles.set(name, cssValue)
    if (applied.styles.get(name) !== cssValue) {
      element.style.setProperty(name, cssValue)
    }
  }
  for (const name of applied.styles.keys()) {
    if (!styles.has(name)) {
      element.style.removeProperty(name)
    }
  }
  applied.styles = styles

  // handlers: one listener per type, always calling the latest handler
  applied.handlers = handlers
  for (const key of handlers.keys()) {
    if (!applied.listeners.has(key)) {
      const listener = (event: Event) => {
        if ((event as Event & { baseUIHandlerPrevented?: boolean }).baseUIHandlerPrevented) {
          return
        }
        applied.handlers.get(key)?.(event)
      }
      applied.listeners.set(key, listener)
      const [type, capture] = key.split(':')
      element.addEventListener(type, listener, capture === 'capture')
    }
  }
}

export const applyProps = (
  element: HTMLElement,
  props: Props,
  applied: AppliedProps,
  skip?: (name: string) => boolean,
) => apply(element, props, applied, skip, writeProperty)

/** `applyProps` for an element that is not a form control: `value`, `checked` and the like are attributes. */
export const applyPlainProps = (element: HTMLElement, props: Props, applied: AppliedProps) =>
  apply(element, props, applied, undefined, undefined)

export function removeListeners(element: HTMLElement, applied: AppliedProps) {
  for (const [key, listener] of applied.listeners) {
    const [type, capture] = key.split(':')
    element.removeEventListener(type, listener, capture === 'capture')
  }
  applied.listeners.clear()
}

/**
 * `writeClassAndStyle` where a class that replaces another takes its place, as a class string
 * rewritten whole does: `paused-true` stays where `paused-false` was.
 */
export function writeClasses(
  element: HTMLElement,
  added: Parameters<typeof writeClassAndStyle>[1],
  classes: string[],
  style: Record<string, string>,
) {
  const gone = added.classes.filter((name) => !classes.includes(name))
  const fresh = classes.filter((name) => !element.classList.contains(name))
  const at =
    gone.length && fresh.length
      ? Array.from(element.classList).findIndex((name) => gone.includes(name))
      : -1
  if (at >= 0) {
    const tokens = Array.from(element.classList)
    tokens.splice(at, 0, ...fresh)
    element.className = tokens.filter((name) => !gone.includes(name)).join(' ')
  }
  writeClassAndStyle(element, added, classes, style)
}
