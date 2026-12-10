import { getFilter } from '@hamur/ui-dom'
import {
  mentionInputKind,
  mentionInputPrimitive,
  mentionInputTags,
} from '@hamur/ui-dom/mention-input'
import { comboboxInput, defineCombobox } from '../internals/combobox'
import { addStatus } from '../internals/commit'
import { changeEvents } from '../internals/events'
import { ELEMENT_PREFIX } from '../internals/prefix'
import { parentOf, type Elements } from '../internals/primitive'
import { keepAuthored } from '../internals/text'

const ROOT = `${ELEMENT_PREFIX}-mention-input`
/** The Roots whose parts have bound: the runtime's effects wait for that first commit. */
const committed = new WeakSet<Element>()
const PROVIDER = `${ELEMENT_PREFIX}-direction-provider`

/** The direction of the closest DirectionProvider where the author wrote `element`, across its portal. */
function directionOf(element: Element) {
  for (let node = parentOf(element); node; node = parentOf(node))
    if (node.localName === PROVIDER)
      return (node as { direction?: string }).direction === 'rtl' ? 'rtl' : 'ltr'
  return 'ltr'
}

const input = keepAuthored(comboboxInput(ROOT, ROOT), 'autocomplete')

const parts: Elements<typeof mentionInputPrimitive, typeof mentionInputTags> = defineCombobox(
  mentionInputPrimitive,
  mentionInputTags,
  mentionInputKind,
  ROOT,
  {
    // An `autocomplete` the author wrote on the field stays; a form's reset restores `defaultValue`,
    // which the field holds as its own default, as the five's controlled field does.
    input: {
      ...input,
      bind(element, instance, part) {
        const field = element as HTMLTextAreaElement
        if (!field.defaultValue)
          field.defaultValue = (instance.options as { defaultValue?: string }).defaultValue ?? ''
        return input.bind!(element, instance, part)
      },
    },
    status: { rootOf: (host) => host.previousElementSibling },
    // The popup starts at the trigger character's edge unless the author aligns it, and reads in the
    // direction of the closest DirectionProvider, where it was written.
    positioner: {
      options: (host) => (host.hasAttribute('align') ? {} : { align: 'start' }),
      bind(element) {
        const dir = directionOf(element)
        if (element.getAttribute('dir') !== dir) element.setAttribute('dir', dir)
      },
    },
  },
  {
    names: { root: ROOT, parts: ROOT },
    labelableId: true,
    renderer: (host) => ({ rendering: () => !committed.has(host) }),
    // The status region the controller announces into follows the Root; the text and the query
    // are `valuechange` and `querychange` events.
    root: (base) => ({
      ...base,
      options: (host) => ({ ...base.options?.(host), ...changeEvents(host, ['value', 'query']) }),
      bind(element, instance, part) {
        const stop = base.bind?.(element, instance, part)
        const unstatus = addStatus(part.host, `${ROOT}-status`, 'after')
        queueMicrotask(() => {
          committed.add(part.host)
          if (!instance.destroyed) (instance.api as { commit(): void }).commit()
        })
        return () => {
          unstatus()
          ;(stop as (() => void) | undefined)?.()
        }
      },
    }),
  },
)

/**
 * A text field that suggests items after a trigger character: `<hamur-mention-input>` around a
 * `<hamur-mention-input-input>` that wraps your `<textarea>` (or a single-line `<input>`), and the
 * popup parts of an Autocomplete.
 */
export const MentionInput = {
  Root: parts.Root,
  Input: parts.Input,
  Portal: parts.Portal,
  Positioner: parts.Positioner,
  Popup: parts.Popup,
  Arrow: parts.Arrow,
  List: parts.List,
  Item: parts.Item,
  Empty: parts.Empty,
  Group: parts.Group,
  GroupLabel: parts.GroupLabel,
  Row: parts.Row,
  Separator: parts.Separator,
  useFilter: getFilter,
}
