import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import type { CascaderColumn } from '@hamur/ui-core/cascader'
import { getTreeHiddenInputs } from '@hamur/ui-dom'
import {
  CASCADER_ICON,
  CASCADER_ITEM_ICON,
  CascaderFieldLink,
  cascaderColumnsOf,
  cascaderControllerOf,
  cascaderPrimitive,
  cascaderTags,
  cascaderTriggerView,
  cascaderValueOf,
  cascaderValueText,
  getCascaderPopupAttrs,
  getCascaderTriggerAttrs,
  isCascaderEmpty,
} from '@hamur/ui-dom/cascader'
import type {
  CascaderApi,
  CascaderItemRow,
  CascaderOptions,
  CascaderView,
} from '@hamur/ui-dom/cascader'
import { addStatus } from '../internals/commit'
import { keyOf } from '../internals/composite'
import { groupRoot, isRtl } from '../internals/field'
import { labelHooks, withRootOptions } from '../internals/list'
import { changeEvents } from '../internals/own-parts'
import { definePickerPopover, followSelect, joinHooks } from '../internals/picker'
import { ELEMENT_PREFIX } from '../internals/prefix'
import { defineParts, hasChildren } from '../internals/primitive'
import type { PartHooks } from '../internals/primitive'
import { partsIn, renderEach, valueKey } from '../internals/template'
import { textControl } from '../internals/text'
import { defaultValueOf, treeForm } from '../internals/tree'

type Props = Record<string, any>
type View = { state: unknown; options: unknown }

const ROOT = `${ELEMENT_PREFIX}-cascader`
const COLUMNS = `${ROOT}-columns`
const COLUMN = `${ROOT}-column`
const ITEM = `${ROOT}-item`
const POPUP = `${ROOT}-popup`
const ROW_PARTS = [`${ITEM}-text`, `${ITEM}-indicator`, `${ITEM}-icon`]

const api = (instance: AnyInstance) => instance.api as unknown as CascaderApi
const controllerOf = (view: View) =>
  cascaderControllerOf(view.state as CascaderView, view.options as CascaderOptions)

/** The cascader's hidden inputs: a cascade's form value is the checked items `cascadeValue` keeps. */
const hidden = (view: View) => {
  const options = view.options as CascaderOptions
  return getTreeHiddenInputs({
    value:
      options.cascade && options.multiple
        ? controllerOf(view).getFormValue()
        : cascaderValueOf(view.state as CascaderView, options),
    multiple: options.multiple,
    name: options.name,
    id: undefined,
    required: options.required,
    itemToStringValue: options.itemToStringValue,
  })
}

const popover = definePickerPopover(ROOT, 'cascader', {
  trigger: (instance, own) => getCascaderTriggerAttrs(instance, { disabled: own.disabled }),
  popup: (instance, own) => getCascaderPopupAttrs(instance, own),
  api: (instance) => ({
    openChange: api(instance).openChange as never,
    setTrigger: (element) => api(instance).setTrigger(element),
    popupKeyDown: (event) => api(instance).popupKeyDown(event),
    triggerKeyDown: (event, disabled) => api(instance).triggerKeyDown(event, disabled),
    triggerFocus: () => api(instance).triggerFocus(),
    triggerBlur: (related) => api(instance).triggerBlur({ relatedTarget: related } as FocusEvent),
  }),
  model: cascaderTriggerView,
  more: ['arrow', 'backdrop'],
  modal: true,
})

const group = withRootOptions(groupRoot(CascaderFieldLink, { scoped: false, groupField: true }))

/** The elements whose text is their own: written while the author gave them no content. */
const owned = new WeakSet<Element>()

/**
 * A part that shows `text` while the author wrote no content in it, or content that is its text
 * already (a server template's), after each render.
 */
const textHooks = (text: (view: View, host: HTMLElement) => string): PartHooks => ({
  bind(element, instance, { host }) {
    if (hasChildren(element) && element.textContent !== text(instance, host)) return undefined
    owned.add(element)
    const write = () => {
      const next = text(instance, host)
      if (element.textContent !== next) element.textContent = next
    }
    write()
    const stop = followSelect(instance, (state, options) => text({ state, options }, host), write)
    return () => {
      stop()
      owned.delete(element)
    }
  },
  attrs(attrs, instance, target) {
    if (owned.has(target)) {
      const next = text(instance, target as HTMLElement)
      if (target.textContent !== next) target.textContent = next
    }
    return attrs
  },
})

/** The id of the Columns around `host`, which its columns and items name their ids after. */
const treeIdOf = (host: Element) => {
  const columns = host.closest(COLUMNS)
  return columns ? columns.id || keyOf(columns) : undefined
}

const DEFAULT_COLUMN = `<${COLUMN}></${COLUMN}>`
const DEFAULT_ITEM = `<${ITEM}><${ITEM}-indicator></${ITEM}-indicator><${ITEM}-text></${ITEM}-text><${ITEM}-icon></${ITEM}-icon></${ITEM}>`

const markup = (html: string) => (document: Document) => {
  const template = document.createElement('template')
  template.innerHTML = html
  return template.content
}

const columnKey = (column: CascaderColumn) =>
  column.results ? 'results' : `${column.level}:${valueKey(column.parent)}`

/** A Column's items: a copy of its `<template>` (else an Item with its indicator, text and icon) for each one. */
const renderItems = (element: Element, instance: AnyInstance, host: Props) =>
  renderEach<unknown>(element, instance, {
    entries: () => (host.column as CascaderColumn | undefined)?.items ?? [],
    key: valueKey,
    give(nodes, value) {
      const column = host.column as CascaderColumn | undefined
      for (const item of partsIn(nodes, [ITEM])) {
        if (!Object.is(item.value, value)) item.value = value
        if (item.column !== column) item.column = column
      }
      for (const part of partsIn(nodes, ROW_PARTS)) {
        const row = part.row as CascaderItemRow | undefined
        if (!row || !Object.is(row.value, value) || row.column !== column)
          part.row = { value, column }
      }
    },
    fallback: markup(DEFAULT_ITEM),
  })

const parts = defineParts(cascaderPrimitive, cascaderTags, {
  formAssociated: true,
  form: treeForm(hidden, controllerOf),
  parts: {
    root: joinHooks(group, popover.rootHooks, {
      options: (host) => ({
        direction: isRtl(host) ? 'rtl' : 'ltr',
        ...defaultValueOf(host),
        ...changeEvents('onHighlightChange')(host),
      }),
      // After each change the controller loads, enters and focuses what the highlight asks for.
      bind(_, instance) {
        let queued = false
        const sync = () => {
          if (queued) return
          queued = true
          queueMicrotask(() => {
            queued = false
            api(instance).sync()
          })
        }
        sync()
        return followSelect(
          instance,
          (state, options) => {
            const view = state as CascaderView
            return [
              view.value,
              view.revision,
              view.inputValue,
              view.hasInput,
              (options as Props).open,
            ]
          },
          sync,
        )
      },
    }),
    label: labelHooks((instance, id) => api(instance).setLabelId(id)),
    value: {
      ...textHooks(({ state, options }, host) =>
        isCascaderEmpty(state, options)
          ? String((host as Props).placeholder ?? host.getAttribute('placeholder') ?? '')
          : cascaderValueText(state, options),
      ),
      options: (host) => ({ id: host.id || keyOf(host) }),
    },
    icon: textHooks(() => CASCADER_ICON),
    // The author's content names it; without any, its `aria-label` does.
    clear: { options: (host) => ({ hasChildren: hasChildren(host.firstElementChild ?? host) }) },
    input: { ...textControl, options: (host) => ({ inPopup: host.closest(POPUP) !== null }) },
    // The tree: a copy of its `<template>` (else a Column) for each column of the open path.
    columns: {
      options: (host) => ({
        id: host.id || keyOf(host),
        'aria-label': host.getAttribute('aria-label') ?? undefined,
        'aria-labelledby': host.getAttribute('aria-labelledby') ?? undefined,
        inPopup: host.closest(POPUP) !== null,
      }),
      bind(element, instance, { host }) {
        const remove = addStatus(host, `${COLUMNS}-status`, 'after')
        const stop = renderEach<CascaderColumn>(element, instance, {
          entries: (view) => cascaderColumnsOf(view.state, view.options),
          key: columnKey,
          give(nodes, column) {
            for (const part of partsIn(nodes, [COLUMN]))
              if (part.column !== column) part.column = column
          },
          fallback: markup(DEFAULT_COLUMN),
        })
        return () => {
          stop()
          remove()
        }
      },
    },
    column: {
      options: (host) => ({ key: keyOf(host), treeId: treeIdOf(host) }),
      bind: (element, instance, { host }) => renderItems(element, instance, host as Props),
    },
    item: {
      options: (host) => ({ key: keyOf(host), id: host.id || keyOf(host), treeId: treeIdOf(host) }),
    },
    itemText: textHooks(({ state, options }, host) => {
      const row = (host as Props).row as CascaderItemRow | undefined
      return row
        ? cascaderControllerOf(state as CascaderView, options as CascaderOptions).getItemText(
            row.value,
            Boolean(row.column?.results),
          )
        : ''
    }),
    itemIndicator: { options: (host) => ({ key: keyOf(host) }) },
    itemIcon: { ...textHooks(() => CASCADER_ITEM_ICON), options: (host) => ({ key: keyOf(host) }) },
  },
}) as Props
;(parts.Root.prototype as Props).onOpenChangeComplete = undefined

const more = popover.parts as Props

/**
 * A trigger that opens columns of a hierarchy in a popup, or the columns alone, inline:
 * `<hamur-cascader>` (no element of its own) around its Label, its Trigger with the Value and Icon,
 * the Clear, and the Portal, Positioner and Popup with the Input, the
 * `<hamur-cascader-columns>` and the Empty. The Columns render a copy of their `<template>` for
 * each column, and each Column one of its own for each item. Form-associated with no hidden input.
 */
export const Cascader = {
  Root: parts.Root,
  Label: parts.Label,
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
  Columns: parts.Columns,
  Column: parts.Column,
  Item: parts.Item,
  ItemText: parts.ItemText,
  ItemIndicator: parts.ItemIndicator,
  ItemIcon: parts.ItemIcon,
  Empty: parts.Empty,
  Status: parts.Status,
} as Record<string, { new (): HTMLElement; prototype: HTMLElement }>
