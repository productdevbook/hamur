import { isServerRendering } from './server'

// React's unitless style properties; every other number gets `px` (Vue writes it as given).
const UNITLESS = new Set([
  'animationIterationCount',
  'aspectRatio',
  'columnCount',
  'columns',
  'fillOpacity',
  'flex',
  'flexGrow',
  'flexShrink',
  'fontWeight',
  'gridArea',
  'gridColumn',
  'gridColumnEnd',
  'gridColumnStart',
  'gridRow',
  'gridRowEnd',
  'gridRowStart',
  'lineClamp',
  'lineHeight',
  'opacity',
  'order',
  'orphans',
  'scale',
  'stopOpacity',
  'strokeOpacity',
  'strokeWidth',
  'tabSize',
  'widows',
  'zIndex',
  'zoom',
])

/**
 * A style object with React's number handling: numbers get `px` unless the property is unitless.
 * Vue writes a number as given, so `{ width: 1 }` would be dropped. An object stays an object, so
 * a consumer's `style` still merges over it.
 */
export function toVueStyle(style: Record<string, unknown> | null | undefined) {
  const out: Record<string, unknown> = {}
  if (!style) {
    return out
  }
  for (const key of Object.keys(style)) {
    const value = style[key]
    out[key] =
      typeof value === 'number' && value !== 0 && !key.startsWith('--') && !UNITLESS.has(key)
        ? `${value}px`
        : value
  }
  return out
}

/** Sets a `{ current }` object or calls a function ref, as React's `useMergedRefs` does. */
export function assignRef<T>(
  ref: ((value: T | null) => void) | { current: T | null } | null | undefined,
  value: T | null,
) {
  if (typeof ref === 'function') {
    ref(value)
  } else if (ref) {
    ref.current = value
  }
}

/** Writes one inline style property: a custom property or a hyphenated name, or a camelCase one. */
export function setStyleProperty(element: HTMLElement, key: string, value: unknown) {
  const text = value == null ? '' : String(value)
  if (key.includes('-')) {
    if (text === '') {
      element.style.removeProperty(key)
    } else {
      element.style.setProperty(key, text)
    }
    return
  }
  ;(element.style as unknown as Record<string, string>)[key] = text
}

/**
 * Applies an element's inline style a property at a time and only when it changed, as React does.
 * Vue sets every property of a style object again on each patch, which would overwrite a property
 * that something else changed on the element in the meantime (a scroll area's temporary
 * `scroll-snap-type`, a collapsible's `animation-name`). Pass the style through `set` while
 * rendering, leave it out of the rendered props, and call `reset` when the element changes.
 *
 * Create it during setup. On the server there is no element, so `set` returns the style for the
 * render to write; hydration leaves the server's style in place, as no rendered style asks to
 * patch it.
 */
export function createStyleApplier(getElement: () => HTMLElement | null) {
  const serverRendering = isServerRendering()
  let desired: Record<string, unknown> = {}
  let applied: Record<string, unknown> | undefined
  const apply = () => {
    const element = getElement()
    if (!element) {
      return
    }
    const previous = applied ?? {}
    for (const key of Object.keys(previous)) {
      if (!(key in desired)) {
        setStyleProperty(element, key, '')
      }
    }
    for (const [key, value] of Object.entries(desired)) {
      if (applied === undefined || previous[key] !== value) {
        setStyleProperty(element, key, value)
      }
    }
    applied = desired
  }
  return {
    set(style: Record<string, unknown>): Record<string, unknown> | undefined {
      desired = style
      apply()
      return serverRendering ? style : undefined
    },
    /** A new element has none of the style yet. */
    reset() {
      applied = undefined
      apply()
    },
  }
}
