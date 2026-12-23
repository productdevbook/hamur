import {
  searchFieldInputPrimitive,
  searchFieldInputTags,
  searchFieldPrimitive,
  searchFieldTags,
} from '@hamur/ui-dom/search-field'
import { followInstance, instanceOf, provideInstance } from '../internals/composite'
import { ELEMENT_PREFIX } from '../internals/prefix'
import { fieldOf } from '../internals/field'
import { FIELD, defineControl, followContext } from '../internals/form'
import { authorNamed } from '../internals/labels'
import { defineParts } from '../internals/primitive'
import { textControl } from '../internals/text'

// The root is defined first: an Input reads its root's instance when it upgrades.
const root = defineParts(searchFieldPrimitive, searchFieldTags, {
  // Search Highlight's Search is a Search Field Root under its own name.
  roots: [`${ELEMENT_PREFIX}-search-highlight-search`],
  parts: {
    root: {
      options: (host) => ({ fieldDisabled: Boolean(fieldOf(host).disabled) }),
      bind(_, instance, { host, refresh }) {
        const stops = [provideInstance(host, instance), followContext(host, FIELD, refresh)]
        return () => {
          for (const stop of stops) stop()
        }
      },
    },
    clear: authorNamed,
  },
})

const hints = new WeakMap<Element, Record<string, string>>()

/**
 * The keyboard hints the author wrote on the `<input>`, read before the part writes its own: the
 * attributes of the `inputMode` and `enterKeyHint` options, which are the element's properties.
 */
function authoredHints(control: Element) {
  let own = hints.get(control)
  if (!own) {
    own = {}
    for (const [attribute, key] of [
      ['inputmode', 'inputMode'],
      ['enterkeyhint', 'enterKeyHint'],
    ])
      if (control.hasAttribute(attribute)) own[key] = control.getAttribute(attribute)!
    hints.set(control, own)
  }
  return own
}

const input = defineControl(searchFieldInputPrimitive, searchFieldInputTags, {
  parts: {
    root: {
      options: (host) => ({
        root: instanceOf(host, 'search-field'),
        ...(host.firstElementChild && authoredHints(host.firstElementChild)),
      }),
      bind(element, instance, part) {
        const stops = [
          followInstance(part.host, 'search-field', () =>
            (instance.api as { setRoot(root: unknown): void }).setRoot(
              instanceOf(part.host, 'search-field'),
            ),
          ),
          textControl.bind!(element, instance, part),
        ]
        return () => {
          for (const stop of stops) stop?.()
        }
      },
    },
  },
})

/**
 * A search input with a clear button and an icon: `<hamur-search-field>` around
 * `<hamur-search-field-input>` (your `<input>`), `<hamur-search-field-clear>` (your `<button>`)
 * and `<hamur-search-field-icon>`.
 */
export const SearchField = {
  Root: root.Root,
  Input: input.Root,
  Clear: root.Clear,
  Icon: root.Icon,
}
