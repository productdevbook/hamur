import { TreeNameCheck, getTreeHiddenInputs } from '@hamur/ui-dom'
import {
  TreeFieldLink,
  treeControllerOf,
  treePrimitive,
  treeTags,
  treeValueOf,
} from '@hamur/ui-dom/tree'
import type { TreeOptions, TreeView } from '@hamur/ui-dom/tree'
import { addStatus } from '../internals/commit'
import { groupRoot, isRtl } from '../internals/field'
import { named, withRootOptions } from '../internals/list'
import { changeEvents } from '../internals/own-parts'
import { ELEMENT_PREFIX } from '../internals/prefix'
import { defineParts } from '../internals/primitive'
import type { PartHooks } from '../internals/primitive'
import {
  defaultValueOf,
  defineTreeGroup,
  rootInstanceOf,
  treeForm,
  treeItemHooks,
  treePartHooks,
} from '../internals/tree'

const ROOT = `${ELEMENT_PREFIX}-tree`
const ITEM = `${ROOT}-item`

/** The tree's hidden inputs: a cascade's form value is the checked items `cascadeValue` keeps. */
export const treeHidden = (view: { state: unknown; options: unknown }) => {
  const state = view.state as TreeView
  const options = view.options as TreeOptions
  const cascade = options.cascade && options.multiple
  return getTreeHiddenInputs({
    value: cascade ? treeControllerOf(state, options).getFormValue() : treeValueOf(state, options),
    multiple: options.multiple,
    name: options.name,
    id: undefined,
    required: options.required,
    itemToStringValue: options.itemToStringValue,
  })
}

export const treeController = (view: { state: unknown; options: unknown }) =>
  treeControllerOf(view.state as TreeView, view.options as TreeOptions)

const group = groupRoot(TreeFieldLink, { legend: true, scoped: false, groupField: true })
const rooted = withRootOptions(group)

const root: PartHooks = named(TreeNameCheck, {
  ...rooted,
  // The Field's name, the page's direction and `onHighlightChange` as a `highlightchange` event.
  options: (host) => ({
    ...rooted.options?.(host),
    direction: isRtl(host) ? 'rtl' : 'ltr',
    ...defaultValueOf(host),
    ...changeEvents('onHighlightChange')(host),
  }),
  // The status region after the Root, which the five render.
  bind(element, instance, part) {
    const stop = rooted.bind?.(element, instance, part)
    const remove = addStatus(part.host, `${ROOT}-status`, 'after')
    return () => {
      remove()
      ;(stop as (() => void) | undefined)?.()
    }
  },
})

const part = treePartHooks(ITEM)

const parts = defineParts(treePrimitive, treeTags, {
  formAssociated: true,
  form: treeForm(treeHidden, treeController),
  parts: {
    root,
    item: treeItemHooks(ITEM),
    itemContent: part,
    itemText: part,
    itemToggle: part,
    itemIndicator: part,
    status: { rootOf: (host) => host.previousElementSibling },
  },
})

const groupParts = defineTreeGroup(`${ROOT}-group`, ITEM, (host) => rootInstanceOf(host, [ROOT]))

/**
 * A hierarchical list whose parents expand and collapse: `<hamur-tree>` around
 * `<hamur-tree-item>`s, each with its `<hamur-tree-item-content>` and its children in a
 * `<hamur-tree-group>`, followed by its status region. Form-associated with no hidden input.
 */
export const Tree = {
  Root: parts.Root,
  Item: parts.Item,
  ItemContent: parts.ItemContent,
  ItemToggle: parts.ItemToggle,
  ItemIndicator: parts.ItemIndicator,
  ItemText: parts.ItemText,
  Group: groupParts.Root,
  Empty: parts.Empty,
}
