import { autocompleteKind } from '@hamur/ui-dom/autocomplete'
import {
  createSpotlightCommandOptions,
  createSpotlightHandle,
  SpotlightHandle,
  spotlightCommandPrimitive,
  spotlightCommandTags,
  spotlightPrimitive,
  spotlightTags,
} from '@hamur/ui-dom/spotlight'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { defineCombobox } from '../internals/combobox'
import { shownWhen } from '../internals/list'
import { definePopup } from '../internals/popup'
import type { PopupEntry } from '../internals/popup'
import { ELEMENT_PREFIX } from '../internals/prefix'
import { instanceOf, parentOf } from '../internals/primitive'
import type { Elements, PartHooks } from '../internals/primitive'

type Props = Record<string, any>

const ROOT = `${ELEMENT_PREFIX}-spotlight`
const COMMAND = `${ROOT}-command`

const spotlightOf = (host: Element) => {
  for (let node = parentOf(host); node; node = parentOf(node))
    if (node.localName === ROOT) return instanceOf(node)
  return undefined
}

const selectors = new WeakMap<AnyInstance, ReturnType<typeof createSpotlightCommandOptions>>()
const selectorOf = (spotlight: AnyInstance) => {
  let select = selectors.get(spotlight)
  if (!select) selectors.set(spotlight, (select = createSpotlightCommandOptions(spotlight)))
  return select
}
const selectedBy = (spotlight: AnyInstance) =>
  selectorOf(spotlight)(spotlight.state as Props, spotlight.options as Props)

/** The command instance's options are the Root's: its `items`, the query it holds and the forced ones. */
const commandRoot = (base: PartHooks): PartHooks => ({
  ...base,
  options(host) {
    const spotlight = spotlightOf(host)
    return { ...base.options?.(host), ...(spotlight && selectedBy(spotlight)) }
  },
  bind(element, instance, part) {
    const release = base.bind?.(element, instance, part)
    const spotlight = spotlightOf(part.host)
    let last = spotlight && selectedBy(spotlight)
    const stop = spotlight?.watch((tracker) => {
      const view = spotlight.view(tracker)
      const next = selectorOf(spotlight)(view.state as Props, view.options as Props)
      if (next === last) return
      last = next
      part.refresh()
    })
    return () => {
      stop?.()
      ;(release as (() => void) | undefined)?.()
    }
  },
})

const command = defineCombobox(
  spotlightCommandPrimitive,
  spotlightCommandTags,
  autocompleteKind,
  ROOT,
  { status: shownWhen((state) => Boolean(state.settled)) },
  { names: { root: COMMAND, parts: ROOT }, root: commandRoot },
)

const wrapped = new WeakSet<Element>()

/** The Popup's children are the command instance's: they go in its root element, made once. */
const popup: PartHooks = {
  options(host) {
    if (!wrapped.has(host) && !host.querySelector(`:scope > ${COMMAND}`)) {
      wrapped.add(host)
      const root = host.ownerDocument.createElement(COMMAND)
      root.append(...host.childNodes)
      host.append(root)
    }
    return {}
  },
}

const dialog = definePopup(spotlightPrimitive, spotlightTags, { parts: { popup } })

/** A command palette in a dialog: `<hamur-spotlight>` and its parts. */
export const Spotlight: PopupEntry<
  typeof spotlightPrimitive,
  typeof spotlightTags,
  typeof SpotlightHandle,
  typeof createSpotlightHandle
> &
  Pick<
    Elements<typeof spotlightCommandPrimitive, typeof spotlightCommandTags>,
    'Input' | 'List' | 'Group' | 'GroupLabel' | 'Item' | 'Separator' | 'Empty' | 'Status'
  > = {
  ...dialog,
  Input: command.Input,
  List: command.List,
  Group: command.Group,
  GroupLabel: command.GroupLabel,
  Item: command.Item,
  Separator: command.Separator,
  Empty: command.Empty,
  Status: command.Status,
  Handle: SpotlightHandle,
  createHandle: createSpotlightHandle,
}

export { SpotlightHandle, createSpotlightHandle }
