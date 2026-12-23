import { getFilter } from '@hamur/ui-dom'
import { tokenFieldKind, tokenFieldPrimitive, tokenFieldTags } from '@hamur/ui-dom/token-field'
import { defineCombobox } from '../internals/combobox'
import { addStatus } from '../internals/commit'
import { changeEvents } from '../internals/events'
import { LABELABLE, contextOf, followContext } from '../internals/form'
import { controlIdOf } from '../internals/list'
import { ELEMENT_PREFIX } from '../internals/prefix'
import { parentOf, type Elements } from '../internals/primitive'
import type { Labelable } from '../internals/field'

const ROOT = `${ELEMENT_PREFIX}-token-field`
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

const parts: Elements<typeof tokenFieldPrimitive, typeof tokenFieldTags> = defineCombobox(
  tokenFieldPrimitive,
  tokenFieldTags,
  tokenFieldKind,
  ROOT,
  {
    // The element is the editing host: the controller writes its content as it binds.
    input: {
      options(host) {
        const labelable = contextOf(host, LABELABLE)?.value as Labelable | undefined
        if (!host.id) {
          const id = controlIdOf(host, ROOT)
          if (id) host.id = id
        }
        return { fieldLabelId: labelable?.labelId }
      },
      bind(_element, _instance, part) {
        return followContext(part.host, LABELABLE, part.refresh)
      },
    },
    status: { rootOf: (host) => host.previousElementSibling },
    tokenStatus: { rootOf: (host) => host.previousElementSibling?.previousElementSibling ?? null },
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
    hiddenTag: 'textarea',
    renderer: (host) => ({ rendering: () => !committed.has(host) }),
    // The status regions the controller announces into follow the Root; the content and the query
    // are `valuechange` and `querychange` events.
    root: (base) => ({
      ...base,
      options: (host) => ({ ...base.options?.(host), ...changeEvents(host, ['value', 'query']) }),
      bind(element, instance, part) {
        const stop = base.bind?.(element, instance, part)
        const unstatus = addStatus(part.host, `${ROOT}-status`, 'after')
        const untokenStatus = addStatus(
          part.host.nextElementSibling as HTMLElement,
          `${ROOT}-token-status`,
          'after',
        )
        queueMicrotask(() => {
          committed.add(part.host)
          if (!instance.destroyed) (instance.api as { commit(): void }).commit()
        })
        return () => {
          untokenStatus()
          unstatus()
          ;(stop as (() => void) | undefined)?.()
        }
      },
    }),
  },
)

/**
 * A field of text and tokens that suggests items after a trigger character: `<hamur-token-field>`
 * around a `<hamur-token-field-input>`, which is the editing host, and the popup parts of an
 * Autocomplete.
 */
export const TokenField = {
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
