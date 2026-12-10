import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import {
  TREE_SELECT_ICON,
  TreeSelectFieldLink,
  getTreeSelectPopupAttrs,
  getTreeSelectTriggerAttrs,
  isTreeSelectEmpty,
  treeSelectPrimitive,
  treeSelectTags,
  treeSelectTriggerView,
  treeSelectValueText,
} from '@hamur/ui-dom/tree-select'
import type { TreeSelectApi } from '@hamur/ui-dom/tree-select'
import { addStatus } from '../internals/commit'
import { keyOf } from '../internals/composite'
import { groupRoot, isRtl } from '../internals/field'
import { withRootOptions } from '../internals/list'
import { changeEvents } from '../internals/own-parts'
import { definePickerPopover, followSelect, joinHooks } from '../internals/picker'
import { ELEMENT_PREFIX } from '../internals/prefix'
import { defineParts, hasChildren } from '../internals/primitive'
import type { PartHooks } from '../internals/primitive'
import {
  defaultValueOf,
  defineTreeGroup,
  rootInstanceOf,
  treeForm,
  treeItemHooks,
  treePartHooks,
} from '../internals/tree'
import { treeController, treeHidden } from '../tree/index'

type Props = Record<string, any>

const ROOT = `${ELEMENT_PREFIX}-tree-select`
const ITEM = `${ROOT}-item`
const api = (instance: AnyInstance) => instance.api as unknown as TreeSelectApi

const popover = definePickerPopover(ROOT, 'tree-select', {
  trigger: (instance, own) => getTreeSelectTriggerAttrs(instance, { disabled: own.disabled }),
  popup: (instance, own) => getTreeSelectPopupAttrs(instance, own),
  api: (instance) => ({
    openChange: api(instance).openChange as never,
    setTrigger: (element) => api(instance).setTrigger(element),
    popupKeyDown: (event) => api(instance).popupKeyDown(event),
    triggerKeyDown: (event, disabled) => api(instance).triggerKeyDown(event, disabled),
  }),
  model: treeSelectTriggerView,
  more: ['arrow', 'backdrop'],
  modal: true,
})

const group = withRootOptions(groupRoot(TreeSelectFieldLink, { scoped: false, groupField: true }))

/**
 * A part that shows `text` of the tree select while the author wrote no content in it, or content
 * that is its text already (a server template's).
 */
const textHooks = (
  text: (state: unknown, options: unknown, host: HTMLElement) => string,
): PartHooks => ({
  bind(element, instance, { host }) {
    if (
      hasChildren(element) &&
      element.textContent !== text(instance.state, instance.options, host)
    )
      return undefined
    const write = () => {
      const next = text(instance.state, instance.options, host)
      if (element.textContent !== next) element.textContent = next
    }
    write()
    return followSelect(instance, (state, options) => text(state, options, host), write)
  },
})

const part = treePartHooks(ITEM)

const parts = defineParts(treeSelectPrimitive, treeSelectTags, {
  formAssociated: true,
  form: treeForm(treeHidden, treeController),
  parts: {
    root: joinHooks(group, popover.rootHooks, {
      options: (host) => ({
        direction: isRtl(host) ? 'rtl' : 'ltr',
        ...defaultValueOf(host),
        ...changeEvents('onHighlightChange')(host),
      }),
    }),
    // Its id (the author's, else one of its own) is what the Trigger and the Input control; its
    // status region follows it.
    tree: {
      options: (host) => ({ id: host.id || keyOf(host) }),
      bind: (_, __, { host }) => addStatus(host, `${ROOT}-tree-status`, 'after'),
    },
    item: treeItemHooks(ITEM),
    itemContent: part,
    itemText: part,
    itemToggle: part,
    itemIndicator: part,
    value: textHooks((state, options, host) =>
      isTreeSelectEmpty(state, options)
        ? String((host as Props).placeholder ?? host.getAttribute('placeholder') ?? '')
        : treeSelectValueText(state, options),
    ),
    icon: textHooks(() => TREE_SELECT_ICON),
    // The author's content names it; without any, its `aria-label` does.
    clear: { options: (host) => ({ hasChildren: hasChildren(host.firstElementChild ?? host) }) },
  },
}) as Props
;(parts.Root.prototype as Props).onOpenChangeComplete = undefined

const groupParts = defineTreeGroup(`${ROOT}-group`, ITEM, (host) => rootInstanceOf(host, [ROOT]))
const more = popover.parts as Props

/**
 * A trigger that opens a tree in a popup: `<hamur-tree-select>` (no element of its own) around its
 * Trigger with the Value and Icon, the Clear, and the Portal, Positioner and Popup with the Input,
 * the `<hamur-tree-select-tree>` of Items and the Empty. Form-associated with no hidden input.
 */
export const TreeSelect = {
  Root: parts.Root,
  Trigger: popover.parts.Trigger,
  Value: parts.Value,
  Icon: parts.Icon,
  Clear: parts.Clear,
  Portal: popover.parts.Portal,
  Backdrop: more.Backdrop,
  Positioner: popover.parts.Positioner,
  Popup: popover.parts.Popup,
  Arrow: more.Arrow,
  Input: parts.Input,
  Tree: parts.Tree,
  Item: parts.Item,
  ItemContent: parts.ItemContent,
  ItemToggle: parts.ItemToggle,
  ItemIndicator: parts.ItemIndicator,
  ItemText: parts.ItemText,
  Group: groupParts.Root,
  Empty: parts.Empty,
  Status: parts.Status,
} as Record<string, { new (): HTMLElement; prototype: HTMLElement }>
