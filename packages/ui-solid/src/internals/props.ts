import { ATTRIBUTE_NAMES, styleToString } from '@hamur/ui-core'
import type { Props } from '@hamur/ui-core'

/**
 * Converts `core`'s neutral (React-style) props to what Solid 2 takes (02-adapters, Solid):
 * `className` to `class`, `tabIndex`, `htmlFor`, `readOnly`, ... to their lowercase attributes,
 * `style` as text, camelCase events (`onKeyDown`) except `onDoubleClick` to `onDblClick`.
 * `aria-*` and `data-*` booleans become `"true"` and `"false"` (Solid writes `true` as an empty
 * attribute and removes `false`); `null` and `undefined` remove the attribute.
 */
export function toSolidProps(props: Props): Props {
  const out: Props = {}
  for (const key of Object.keys(props)) {
    const value = props[key]
    if (key === 'className') {
      out.class = value
    } else if (key === 'style') {
      out.style = value && typeof value === 'object' ? styleToString(value) || undefined : value
    } else if (key === 'onDoubleClick') {
      out.onDblClick = value
    } else if (typeof value === 'boolean' && (key.startsWith('aria-') || key.startsWith('data-'))) {
      out[key] = String(value)
    } else {
      const name = ATTRIBUTE_NAMES[key]
      // A leading `^` marks the attribute rather than the property (`defaultValue`); Solid has no
      // such split yet, so the Input port decides how it writes it.
      out[name === undefined ? key : name.replace(/^\^/, '')] = value
    }
  }
  return out
}

const NEUTRAL_NAMES: Record<string, string> = {
  onDblClick: 'onDoubleClick',
  autocomplete: 'autoComplete',
}
for (const [neutral, attribute] of Object.entries(ATTRIBUTE_NAMES)) {
  if (!attribute.startsWith('^')) {
    NEUTRAL_NAMES[attribute] = neutral
  }
}

/**
 * The names a consumer wrote on a Solid part (`tabindex`, `onDblClick`) as `core` knows them, so a
 * consumer's handlers merge with the part's own and getters see them.
 */
export function fromSolidName(name: string) {
  return NEUTRAL_NAMES[name] ?? name
}

/** Whether a prop is the handler of a DOM event: `onKeyDown` for `keydown`, `onDoubleClick` or `onDblClick` for `dblclick`. */
export const isHandlerOf = (name: string, type: string) => {
  const lower = name.toLowerCase()
  return lower === `on${type}` || (type === 'dblclick' && lower === 'ondoubleclick')
}
