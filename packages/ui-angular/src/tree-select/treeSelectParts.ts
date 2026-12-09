import {
  ApplicationRef,
  ElementRef,
  afterEveryRender,
  afterRenderEffect,
  computed,
  effect,
  inject,
  untracked,
} from '@angular/core'
import type { Provider, Signal } from '@angular/core'
import { defaultItemEquality } from '@hamur/ui-core'
import type { GroupFieldInput } from '@hamur/ui-dom/primitive/groupField'
import {
  TREE_SELECT_ICON,
  TreeSelectFieldLink,
  isTreeSelectEmpty,
  treeSelectPrimitive,
  treeSelectTriggerView,
  treeSelectValueText,
} from '@hamur/ui-dom/tree-select'
import type { TreeSelectApi, TreeSelectView } from '@hamur/ui-dom/tree-select'
import { getTreeHiddenInputs, treePrimitive, treeValueOf } from '@hamur/ui-dom/tree'
import type { TreeOptions, TreeView } from '@hamur/ui-dom/tree'
import { useContent } from '../internals/content'
import { injectDirection } from '../internals/direction'
import { injectFieldContext } from '../internals/fieldContext'
import { injectFormContext } from '../internals/formContext'
import { createBaseUiId } from '../internals/ids'
import { injectModel } from '../internals/instanceModel'
import { injectLabelable } from '../internals/labelable'
import { injectOptimistic } from '../internals/optimistic'
import { dropAuthoredAttributes } from '../internals/ownAttributes'
import { injectRoot, instanceOf, renderNow, tokenOf } from '../internals/primitive'
import type { PartHooks, Root } from '../internals/primitive'
import { plain } from '../internals/primitiveForm'
import { lazy } from '../internals/refs'
import { injectSlotElement } from '../internals/slotElement'
import { injectTextControl } from '../internals/textControl'
import { provideVirtualizerHost } from '../internals/virtualizerHost'
import { createTreeHostChannel, injectTreeRows } from '../tree/treeParts'
import { placeAfter, useTreeHiddenInputs } from '../tree/hiddenInputs'
import type { TreeSelectRootBase } from './TreeSelectRoot'

interface Owner {
  [member: string]: any
}

const readiness = new WeakMap<Root, Signal<boolean>>()

/** Whether the Root's inputs are bound: a controlled option takes its default from the first read of its state. */
const readyOf = (root: Root) => readiness.get(root)!

/** What a tree select part reads of its Root. */
export interface TreeSelectHandle {
  readonly root: Root
  instance(): ReturnType<typeof instanceOf>
  api(): TreeSelectApi
  readonly ready: Signal<boolean>
  /** The Trigger's view: the same object while its inputs hold. */
  readonly trigger: Signal<ReturnType<typeof treeSelectTriggerView>>
}

const handles = new WeakMap<object, TreeSelectHandle>()

/**
 * The Root of a part. A part that extends a Popover part reads it before its own fields exist, so
 * it is kept apart from the instance; the first call is in the constructor (an injection context).
 */
export function treeSelectOf(owner: object): TreeSelectHandle {
  let handle = handles.get(owner)
  if (!handle) {
    handle = untracked(() => {
      const root = injectRoot(treeSelectPrimitive)
      const trigger = injectModel(root, treeSelectTriggerView)
      return {
        root,
        instance: () => instanceOf(root),
        api: () => instanceOf(root).api as unknown as TreeSelectApi,
        ready: readyOf(root),
        trigger: computed(() => trigger().value),
      }
    })
    handles.set(owner, handle)
  }
  return handle
}

/** The tree select is the tree its Items, Groups and the parts inside them belong to. */
export const provideTreeSelectRoot = (primitive: typeof treeSelectPrimitive): Provider[] => [
  { provide: tokenOf(treePrimitive), useExisting: tokenOf(primitive) },
]

/**
 * The Root of a tree select: no element. Its Popover side is the Root class's own; the instance
 * reads the Popover's open state and store. The Trigger is the Field's control, and the shared
 * input the Field validates and one hidden input per value follow the Root.
 */
export function injectTreeSelectRoot(owner: Owner): PartHooks {
  const root = injectRoot(treeSelectPrimitive)
  const select = owner as TreeSelectRootBase
  select.bindPicker(root)
  const ready = select.bound
  readiness.set(root, ready)
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const open = select.isOpen
  const popover = select.link
  const direction = injectDirection()
  const optimistic = [
    injectOptimistic(root, owner, 'value'),
    injectOptimistic(root, owner, 'expanded', 'value'),
    injectOptimistic(root, owner, 'inputValue', 'value'),
  ]
  const api = () => instanceOf(root).api as unknown as TreeSelectApi
  const view = () => instanceOf(root).state as unknown as TreeSelectView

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
  const link = lazy(() => new TreeSelectFieldLink(instanceOf(root)))
  effect(() => {
    // The Field's state takes the options the inputs bind after the first pass.
    if (!ready()) return
    void root.options!()
    link().write(input())
    untracked(() => root.revision.update((count) => count + 1))
  })
  const model = injectModel(root, (state, options) => {
    const current = state as TreeView
    const tree = options as TreeOptions
    void current.revision
    return {
      value: treeValueOf(current, tree),
      form: tree.cascade && tree.multiple ? api().controller.getFormValue() : undefined,
      multiple: tree.multiple,
      cascade: tree.cascade && tree.multiple,
      required: tree.required,
      readOnly: tree.readOnly,
      name: tree.name,
      itemToStringValue: tree.itemToStringValue,
      disabled: Boolean(current.field.disabled || tree.disabled),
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
    onFocus: () => view().box.trigger?.focus(),
  })
  // After every render, as React's layout effect: the tree's runtime lets go of the form when its element leaves.
  afterEveryRender(() => {
    if (ready()) api().controller.syncForm(fieldContext.validation.inputRef.current)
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
      getItemChildren: owner['getItemChildren'](),
      loadChildren: owner['loadChildren'](),
      onLoadChildrenError: (item: unknown, error: unknown) =>
        owner['loadChildrenError'].emit({ item, error }),
      onHighlightChange: (next: unknown) => owner['highlightChange'].emit(next),
    }),
  }
}

/** Whether the template gave the host content of its own, read once on the first call. */
function ownContent(host: HTMLElement) {
  let own: boolean | undefined
  return () => (own ??= host.childNodes.length > 0)
}

/** The Value: the selected items' labels, or the placeholder, unless the template gave content or a `children` function. */
export function injectTreeSelectValue(owner: Owner): PartHooks {
  const { root, ready } = treeSelectOf(owner)
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const value = injectModel(root, (state, options) => treeValueOf(state as never, options as never))
  const text = injectModel(root, treeSelectValueText)
  const empty = injectModel(root, isTreeSelectEmpty)
  const own = ownContent(host)
  useContent(
    host,
    () => {
      if (!ready()) return host.textContent
      const children = owner['children']()
      if (typeof children === 'function') return children(value().value)
      return empty().value ? owner['placeholder']() : text().value
    },
    () => typeof owner['children']() === 'function' || !own(),
  )
  return { root }
}

/** The Icon: `▼` unless the template gave content. */
export function injectTreeSelectIcon(owner: Owner): PartHooks {
  const { root } = treeSelectOf(owner)
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const own = ownContent(host)
  useContent(
    host,
    () => TREE_SELECT_ICON,
    () => !own(),
  )
  return { root }
}

/** The Clear: named "Clear" unless the template gave it content. */
export function injectTreeSelectClear(owner: Owner): PartHooks {
  const { root } = treeSelectOf(owner)
  const own = ownContent(inject<ElementRef<HTMLElement>>(ElementRef).nativeElement)
  return { root, props: () => ({ hasChildren: own() }) }
}

/** The Input: a text control of the tree select. */
export function injectTreeSelectInput(owner: Owner): PartHooks {
  dropAuthoredAttributes('value')
  const { root } = treeSelectOf(owner)
  return {
    root,
    ...injectTextControl(
      root,
      (instance) =>
        (instance as unknown as { part(slot: string, props: object): never }).part('input', {}),
      () => ({}),
      renderNow(inject(ApplicationRef)),
    ),
  }
}

/** The rows of the tree's Virtualizer, the active one the highlighted row while an Input is bound. */
export const provideTreeSelectVirtualizerHost: Provider[] = provideVirtualizerHost(() => {
  const root = injectRoot(treeSelectPrimitive)
  const rows = injectTreeRows(root)
  const highlighted = injectModel(root, (state, options) => {
    const current = state as TreeSelectView
    void current.revision
    const controller = (instanceOf(root).api as unknown as TreeSelectApi).controller
    return {
      value: controller.getHighlightedValue(),
      active: current.hasInput,
      isEqual: (options as TreeOptions).isItemEqualToValue ?? defaultItemEquality,
    }
  })
  const activeIndex = computed(() => {
    const { value, active, isEqual } = highlighted().value
    const all = rows()
    return all.length && active && value !== undefined
      ? all.findIndex((row) => isEqual(row.value, value))
      : -1
  })
  return createTreeHostChannel(root, 'TreeSelect', () => ({
    collection: rows() as never,
    activeItem: activeIndex() === -1 ? null : { index: activeIndex(), scroll: false },
  }))
})

/**
 * The Tree: the tree's root slot on the Root's instance, its id the author's or generated, with
 * the status region as its next sibling. It binds after the items inside it.
 */
export function injectTreeSelectTree(owner: Owner): PartHooks {
  const { root } = treeSelectOf(owner)
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const generated = createBaseUiId()
  const status = injectSlotElement(root, 'treeStatus', 'div')
  effect(() => untracked(() => placeAfter(host, status.element)))
  return {
    root,
    late: true,
    props: (authored = {}) => ({
      id: (owner['id']() as string | undefined) ?? generated,
      'aria-label': authored['aria-label'],
      'aria-labelledby': authored['aria-labelledby'],
    }),
  }
}
