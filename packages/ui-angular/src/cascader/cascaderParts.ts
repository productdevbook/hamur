import {
  ApplicationRef,
  ElementRef,
  InjectionToken,
  afterEveryRender,
  afterRenderEffect,
  computed,
  effect,
  inject,
  untracked,
} from '@angular/core'
import type { Provider, Signal } from '@angular/core'
import type { CascaderColumn } from '@hamur/ui-core'
import {
  CASCADER_ICON,
  CASCADER_ITEM_ICON,
  CascaderFieldLink,
  cascaderColumnsOf,
  cascaderPathsOf,
  cascaderPrimitive,
  cascaderTriggerView,
  cascaderValueOf,
  cascaderValueText,
  isCascaderDisabled,
  isCascaderEmpty,
  warnCascaderPartOutsideRoot,
} from '@hamur/ui-dom/cascader'
import type {
  CascaderApi,
  CascaderItemRow,
  CascaderOptions,
  CascaderView,
} from '@hamur/ui-dom/cascader'
import { defaultItemEquality } from '@hamur/ui-core'
import type { GroupFieldInput } from '@hamur/ui-dom/primitive/groupField'
import { getTreeHiddenInputs } from '@hamur/ui-dom/tree'
import { useContent } from '../internals/content'
import { useRenderEffectOn } from '../internals/effects'
import { ATTRS, useHostProps } from '../internals/hostProps'
import { injectDirection } from '../internals/direction'
import { injectFieldContext } from '../internals/fieldContext'
import { injectFormContext } from '../internals/formContext'
import { createBaseUiId, newKey } from '../internals/ids'
import { injectModel } from '../internals/instanceModel'
import { injectLabelable } from '../internals/labelable'
import { useBaseUiId, useRegisteredLabelId } from '../internals/labelableHooks'
import { injectOptimistic } from '../internals/optimistic'
import { dropAuthoredAttributes } from '../internals/ownAttributes'
import { useHostPresence } from '../internals/presence'
import { injectRoot, instanceOf, renderNow, tokenOf } from '../internals/primitive'
import type { PartHooks, Root } from '../internals/primitive'
import { plain } from '../internals/primitiveForm'
import { lazy } from '../internals/refs'
import { injectSlotElement } from '../internals/slotElement'
import { injectTextControl } from '../internals/textControl'
import {
  injectVirtualizerHost,
  injectVirtualizerItem,
  provideVirtualizerHost,
} from '../internals/virtualizerHost'
import type { VirtualizerHostHandle } from '../internals/virtualizerHost'
import { placeAfter, useTreeHiddenInputs } from '../tree/hiddenInputs'
import type { CascaderRootBase } from './CascaderRoot'

interface Owner {
  [member: string]: any
}

const readiness = new WeakMap<Root, Signal<boolean>>()

/** Whether the Root's inputs are bound: a controlled option takes its default from the first read of its state. */
const readyOf = (root: Root) => readiness.get(root)!

/** Whether the parts render inside `Cascader.Popup` (the columns are inline otherwise). */
export const CASCADER_POPUP = new InjectionToken<boolean>('BaseUiCascaderPopup')

/** The id of the Columns the parts are placed in, which its columns and items name. */
export interface CascaderColumnsContext {
  id: Signal<string>
}

/** The column the Items inside a Column read. */
export interface CascaderColumnContext {
  column: Signal<CascaderColumn>
  handle: VirtualizerHostHandle
  state: Signal<ReturnType<typeof columnState>>
}

/** The item the parts inside an Item read: its value and its column. */
export interface CascaderItemContext {
  row: Signal<CascaderItemRow>
}

const CASCADER_COLUMNS = new InjectionToken<CascaderColumnsContext>('BaseUiCascaderColumns')
const CASCADER_COLUMN = new InjectionToken<CascaderColumnContext>('BaseUiCascaderColumn')
const CASCADER_ITEM = new InjectionToken<CascaderItemContext>('BaseUiCascaderItem')

/** What a cascader part reads of its Root. */
export interface CascaderHandle {
  /** `null` outside a Root, where the part renders nothing. */
  readonly root: Root | null
  instance(): ReturnType<typeof instanceOf>
  api(): CascaderApi
  readonly ready: Signal<boolean>
  /** The Trigger's view: the same object while its inputs hold. */
  readonly trigger: Signal<ReturnType<typeof cascaderTriggerView>>
}

const handles = new WeakMap<object, CascaderHandle>()

const NOT_READY = computed(() => false)

/**
 * The Root of a part that extends a Popover part. It is read before the part's own fields exist,
 * so it is kept apart from the instance; the first call is in the constructor (an injection
 * context). Outside a Root it warns and the part renders nothing: the handle is never ready.
 */
export function cascaderOf(owner: object, part: string): CascaderHandle {
  let handle = handles.get(owner)
  if (!handle) {
    handle = untracked(() => {
      const root = optionalRoot(part)
      if (!root) {
        const missing = () => {
          throw new Error(`Base UI: <Cascader.${part}> has no <Cascader.Root>.`)
        }
        return {
          root,
          instance: missing,
          api: missing,
          ready: NOT_READY,
          trigger: computed(missing),
        }
      }
      const trigger = injectModel(root, cascaderTriggerView)
      return {
        root,
        instance: () => instanceOf(root),
        api: () => instanceOf(root).api as unknown as CascaderApi,
        ready: readyOf(root),
        trigger: computed(() => trigger().value),
      }
    })
    handles.set(owner, handle)
  }
  return handle
}

/** The Root of a part; outside a Root it warns once and the part renders nothing. */
function optionalRoot(part: string): Root | null {
  const root = inject(tokenOf(cascaderPrimitive), { optional: true })
  if (!root) {
    warnCascaderPartOutsideRoot(part)
    useHostPresence(
      inject<ElementRef<HTMLElement>>(ElementRef).nativeElement,
      () => false,
      `Cascader${part}`,
    )
  }
  return root
}

const apiOf = (root: Root) => instanceOf(root).api as unknown as CascaderApi

/**
 * The Root of a cascader: no element. Its Popover side is the Root class's own, inline too; the
 * instance reads the Popover's open state and store. The Trigger (inline, the highlighted item) is
 * the Field's control, and the shared input the Field validates and one hidden input per value
 * follow the Root.
 */
export function injectCascaderRoot(owner: Owner): PartHooks {
  const root = injectRoot(cascaderPrimitive)
  const picker = owner as CascaderRootBase
  picker.bindPicker(root)
  const ready = picker.bound
  readiness.set(root, ready)
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const open = picker.isOpen
  const popover = picker.link
  const direction = injectDirection()
  const optimistic = [
    injectOptimistic(root, owner, 'value'),
    injectOptimistic(root, owner, 'inputValue', 'value'),
  ]
  const view = () => instanceOf(root).state as unknown as CascaderView

  const fieldContext = injectFieldContext()
  const own = plain(fieldContext)
  // A name a control registered is not the Field's own.
  const field = new Proxy(own, { get: (_, key) => own[key === 'name' ? 'nameProp' : key] })
  const form = injectFormContext()
  const labelable = injectLabelable()
  const scope = labelable.provided ? plain(labelable) : { ...plain(labelable) }
  const id = computed(() => (owner['id']() as string | undefined) ?? root.id)
  const input = computed(
    () =>
      ({
        id: id(),
        field,
        form,
        labelable: scope,
        scope: undefined,
        legendId: undefined,
      }) as unknown as GroupFieldInput,
  )
  const link = lazy(() => new CascaderFieldLink(instanceOf(root)))
  effect(() => {
    // The Field's state takes the options the inputs bind after the first pass.
    if (!ready()) return
    void root.options!()
    link().write(input())
    untracked(() => root.revision.update((count) => count + 1))
  })
  const model = injectModel(root, (state, options) => {
    const current = state as CascaderView
    const cascader = options as CascaderOptions
    void current.revision
    return {
      value: cascaderValueOf(current, cascader),
      form:
        cascader.cascade && cascader.multiple ? apiOf(root).controller.getFormValue() : undefined,
      multiple: cascader.multiple,
      cascade: cascader.cascade && cascader.multiple,
      required: cascader.required,
      readOnly: cascader.readOnly,
      name: cascader.name,
      itemToStringValue: cascader.itemToStringValue,
      disabled: isCascaderDisabled(current, cascader),
    }
  })
  const current = computed(() => (ready() ? model().value : null))
  afterRenderEffect(() => {
    const next = input()
    void current()
    void root.options!()
    if (ready()) link().sync(next)
  })

  const name = computed(() => fieldContext.name() ?? current()?.name)
  const disabled = computed(() => Boolean(fieldContext.disabled()) || Boolean(current()?.disabled))
  const hidden = computed(() => {
    const state = current()
    return getTreeHiddenInputs({
      value: state?.cascade ? state.form : (state?.value ?? null),
      multiple: state?.multiple ?? false,
      name: name(),
      id: id(),
      required: state?.required ?? false,
      itemToStringValue: state?.itemToStringValue,
    })
  })
  useTreeHiddenInputs({
    host,
    anchor: () => null,
    // The instance reads `defaultValue` when it is made: it waits for the first render.
    controller: { syncForm: () => {} },
    field: fieldContext,
    hidden,
    disabled,
    readOnly: () => Boolean(current()?.readOnly),
    required: () => Boolean(current()?.required),
    name,
    form: () => owner['form']() as string | undefined,
    inputRef: () => owner['inputRef'](),
    onFocus: () => {
      const { trigger } = view().box
      if (trigger) trigger.focus()
      else apiOf(root).controller.focusHighlighted()
    },
  })
  // After every render, as React's commit: the loads, the focus and the scroll follow what this commit rendered.
  afterEveryRender(() => {
    if (!ready()) return
    apiOf(root).controller.syncForm(fieldContext.validation.inputRef.current)
    apiOf(root).sync()
  })

  return {
    root,
    options: () => ({
      open: open(),
      popover,
      direction: direction(),
      ...Object.assign({}, ...optimistic.map((read) => read())),
      isItemEqualToValue: owner['isItemEqualToValue'](),
      itemToStringLabel: owner['itemToStringLabel'](),
      itemToStringValue: owner['itemToStringValue'](),
      isItemDisabled: owner['isItemDisabled'](),
      isItemSelectable: owner['isItemSelectable'](),
      getItemChildren: owner['getItemChildren'](),
      loadChildren: owner['loadChildren'](),
      onItemHighlighted: owner['onItemHighlighted'](),
      onLoadChildrenError: (item: unknown, error: unknown) =>
        owner['loadChildrenError'].emit({ item, error }),
      onHighlightChange: (next: unknown) => owner['highlightChange'].emit(next),
    }),
  }
}

/** The cascader's engine, made from the options when first read. */
export function injectCascaderController() {
  const root = inject(tokenOf(cascaderPrimitive))
  return () => apiOf(root).controller
}

/** Whether the template gave the host content of its own, read once on the first call. */
function ownContent(host: HTMLElement) {
  let own: boolean | undefined
  return () => (own ??= host.childNodes.length > 0)
}

/**
 * The Label: it names the Trigger, or the Columns when they are inline. A press focuses the
 * Trigger (the highlighted item inline).
 */
export function injectCascaderLabel(owner: Owner): PartHooks {
  const root = optionalRoot('Label')
  if (!root) return { root: null }
  const labelable = injectLabelable()
  const generated = createBaseUiId()
  useRegisteredLabelId(
    () => (owner['id']() as string | undefined) ?? generated,
    (update) => {
      if (labelable.provided) {
        labelable.labelId.set(update(untracked(labelable.labelId)))
      }
      const state = instanceOf(root).state as unknown as CascaderView
      apiOf(root).setLabelId(update(state.labelId))
    },
  )
  return { root, defaults: { id: generated } }
}

/** The Value: the path text, the placeholder, the template's own content or a `children` function. */
export function injectCascaderValue(owner: Owner): PartHooks {
  const root = optionalRoot('Value')
  if (!root) return { root: null }
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const ready = readyOf(root)
  const id = useBaseUiId(() => owner['id']())
  const value = injectModel(root, (state, options) =>
    cascaderValueOf(state as CascaderView, options as CascaderOptions),
  )
  const revision = injectModel(root, (state) => (state as CascaderView).revision)
  const text = injectModel(root, cascaderValueText)
  const empty = injectModel(root, isCascaderEmpty)
  const paths = injectModel(root, cascaderPathsOf)
  const own = ownContent(host)
  useContent(
    host,
    () => {
      if (!ready()) return host.textContent
      void revision()
      const children = owner['children']()
      if (typeof children === 'function') return children(value().value, paths().value)
      return empty().value ? owner['placeholder']() : text().value
    },
    () => typeof owner['children']() === 'function' || !own(),
  )
  return { root, props: () => ({ id: id() }) }
}

/** The Icon: `▼` unless the template gave content. */
export function injectCascaderIcon(_owner: Owner): PartHooks {
  const root = optionalRoot('Icon')
  if (!root) return { root: null }
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const own = ownContent(host)
  useContent(
    host,
    () => CASCADER_ICON,
    () => !own(),
  )
  return { root }
}

/** The Clear: named "Clear" unless the template gave it content. */
export function injectCascaderClear(_owner: Owner): PartHooks {
  const root = optionalRoot('Clear')
  if (!root) return { root: null }
  const own = ownContent(inject<ElementRef<HTMLElement>>(ElementRef).nativeElement)
  return { root, props: () => ({ hasChildren: own() }) }
}

/** The Input: a text control of the cascader, in the popup or inline. */
export function injectCascaderInput(_owner: Owner): PartHooks {
  dropAuthoredAttributes('value')
  const root = optionalRoot('Input')
  if (!root) return { root: null }
  const inPopup = inject(CASCADER_POPUP, { optional: true }) ?? false
  return {
    root,
    // Before the Items: with the Input bound the highlight is virtual and an Item takes no focus.
    early: true,
    props: () => ({ inPopup }),
    ...injectTextControl(
      root,
      (instance) =>
        (instance as unknown as { part(slot: string, props: object): never }).part('input', {
          inPopup,
        }),
      () => ({ inPopup }),
      renderNow(inject(ApplicationRef)),
    ),
  }
}

/** The Columns: the tree. Its id is the author's or generated, and its status region follows it. */
export const provideCascaderColumns: Provider = {
  provide: CASCADER_COLUMNS,
  useFactory: () => ({}) as CascaderColumnsContext,
}

export function injectCascaderColumns(owner: Owner): PartHooks {
  const root = optionalRoot('Columns')
  if (!root) return { root: null }
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const id = useBaseUiId(() => owner['id']())
  Object.assign(inject(CASCADER_COLUMNS), { id } satisfies CascaderColumnsContext)
  const inPopup = inject(CASCADER_POPUP, { optional: true }) ?? false
  const status = injectSlotElement(root, 'columnsStatus', 'div')
  effect(() => untracked(() => placeAfter(host, status.element)))
  return {
    root,
    props: (authored = {}) => ({
      id: id(),
      inPopup,
      'aria-label': authored['aria-label'],
      'aria-labelledby': authored['aria-labelledby'],
    }),
  }
}

/** The columns of the open path, the first one first; the results alone while searching. */
export function injectCascaderColumnList(): Signal<CascaderColumn[]> {
  const root = inject(tokenOf(cascaderPrimitive), { optional: true })
  if (!root) return computed(() => [])
  const model = injectModel(root, cascaderColumnsOf)
  const ready = readyOf(root)
  return computed(() => (ready() ? (model().value as CascaderColumn[]) : []))
}

/** The tree's id, which names the columns. */
export function injectCascaderTreeId(): Signal<string> {
  return inject(CASCADER_COLUMNS).id ?? computed(() => '')
}

/** Whether focus stays in the Input and the items are highlighted only. */
export function injectCascaderVirtualFocus(): Signal<boolean> {
  const root = inject(tokenOf(cascaderPrimitive), { optional: true })
  if (!root) return computed(() => false)
  const model = injectModel(root, (state) => (state as CascaderView).hasInput)
  const ready = readyOf(root)
  return computed(() => (ready() ? model().value : false))
}

const columnState = (
  column: CascaderColumn,
  activeIndex: number,
): {
  collection: readonly unknown[]
  groups: null
  activeItem: { index: number; scroll: boolean } | null
  columns: null
} => ({
  collection: column.items,
  groups: null,
  activeItem: activeIndex === -1 ? null : { index: activeIndex, scroll: false },
  columns: null,
})

/** A Column is a Virtualizer host of its own, registered by level. */
export const provideCascaderColumn: Provider[] = [
  { provide: CASCADER_COLUMN, useFactory: () => ({}) as CascaderColumnContext },
  ...provideVirtualizerHost(() => {
    const context = inject(CASCADER_COLUMN)
    return {
      get host() {
        return context.handle.host
      },
      state: computed(() => context.state() as never),
    }
  }),
]

export function injectCascaderColumn(owner: Owner): PartHooks {
  const root = optionalRoot('Column')
  if (!root) return { root: null }
  const context = inject(CASCADER_COLUMN)
  const columns = inject(CASCADER_COLUMNS, { optional: true })
  const key = newKey()
  const handle = injectVirtualizerHost({ componentName: 'Cascader', itemAria: 'set' })
  const column = computed(() => owner['column']() as CascaderColumn)
  const highlighted = injectModel(root, (state, options) => {
    void (state as CascaderView).revision
    return {
      value: apiOf(root).controller.getHighlightedValue(),
      isEqual: (options as CascaderOptions).isItemEqualToValue ?? defaultItemEquality,
    }
  })
  const activeIndex = computed(() => {
    if (!handle.active()) return -1
    const { value, isEqual } = highlighted().value
    return value === undefined ? -1 : column().items.findIndex((item) => isEqual(item, value))
  })
  Object.assign(context, {
    column,
    handle,
    state: computed(() => columnState(column(), activeIndex())),
  } satisfies CascaderColumnContext)
  const level = computed(() => (column().results ? 1 : column().level))
  const ready = readyOf(root)
  useRenderEffectOn(
    () => [ready(), level()],
    () => (ready() ? apiOf(root).columns.add(untracked(level), handle.registry) : undefined),
  )
  return {
    root,
    props: () => ({ key, column: column(), treeId: columns?.id() }),
  }
}

const sameRow = (a: CascaderItemRow, b: CascaderItemRow) =>
  Object.is(a.value, b.value) && a.column === b.column

/** The Item: its row for the parts inside it. */
export const provideCascaderItem: Provider = {
  provide: CASCADER_ITEM,
  useFactory: () => ({}) as CascaderItemContext,
}

export function injectCascaderItem(owner: Owner): PartHooks {
  const root = optionalRoot('Item')
  if (!root) return { root: null }
  const column = inject(CASCADER_COLUMN, { optional: true })
  const columns = inject(CASCADER_COLUMNS, { optional: true })
  const virtualRow = injectVirtualizerItem()
  const key = newKey()
  const id = useBaseUiId(() => owner['id']())
  const row = computed<CascaderItemRow>(
    () => ({ value: owner['value'](), column: column?.column() }),
    { equal: sameRow },
  )
  Object.assign(inject(CASCADER_ITEM), { row } satisfies CascaderItemContext)
  return {
    root,
    props: () => ({
      key,
      value: owner['value'](),
      index: owner['index']() ?? virtualRow?.().index,
      id: id(),
      column: column?.column(),
      treeId: columns?.id(),
    }),
  }
}

/** A part placed in an Item: its own key and the Item's row. */
function injectItemPart(part: string) {
  const root = optionalRoot(part)
  if (!root) return null
  const item = inject(CASCADER_ITEM, { optional: true })
  return { root, row: item?.row, key: newKey() }
}

/** The ItemText: the item's text unless the template gave content. */
export function injectCascaderItemText(_owner: Owner): PartHooks {
  const found = injectItemPart('ItemText')
  if (!found) return { root: null }
  const { root, row, key } = found
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const revision = injectModel(root, (state) => (state as CascaderView).revision)
  const ready = readyOf(root)
  const own = ownContent(host)
  useContent(
    host,
    () => {
      if (!ready()) return host.textContent
      void revision()
      const item = row?.()
      return item
        ? apiOf(root).controller.getItemText(item.value, Boolean(item.column?.results))
        : null
    },
    () => !own(),
  )
  return { root, props: () => ({ key, row: row?.() }) }
}

export function injectCascaderItemIndicator(_owner: Owner): PartHooks {
  const found = injectItemPart('ItemIndicator')
  if (!found) return { root: null }
  const { root, row, key } = found
  return { root, props: () => ({ key, row: row?.() }) }
}

/** The ItemIcon: `›` unless the template gave content. */
export function injectCascaderItemIcon(_owner: Owner): PartHooks {
  const found = injectItemPart('ItemIcon')
  if (!found) return { root: null }
  const { root, row, key } = found
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const own = ownContent(host)
  useContent(
    host,
    () => CASCADER_ITEM_ICON,
    () => !own(),
  )
  return { root, props: () => ({ key, row: row?.() }) }
}

export function injectCascaderEmpty(_owner: Owner): PartHooks {
  const root = optionalRoot('Empty')
  return root ? { root } : { root: null }
}

/** The Status: outside a Root it is a plain region, as before. */
export function injectCascaderStatus(owner: Owner): PartHooks {
  const root = inject(tokenOf(cascaderPrimitive), { optional: true })
  if (root) return { root }
  useHostProps({
    owner,
    selector: 'hamurCascaderStatus',
    element: inject<ElementRef<HTMLElement>>(ElementRef).nativeElement,
    state: () => ({}),
    className: owner['className'],
    style: owner['styleFn'],
    props: () => [ATTRS],
  })
  return {
    root: null,
    attrs: () => ({ role: 'status', 'aria-live': 'polite', 'aria-atomic': 'true' }),
  }
}
