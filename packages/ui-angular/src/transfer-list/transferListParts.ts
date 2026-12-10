import {
  ElementRef,
  InjectionToken,
  Renderer2,
  afterEveryRender,
  afterNextRender,
  afterRenderEffect,
  computed,
  effect,
  inject,
  untracked,
  DestroyRef,
  ApplicationRef,
} from '@angular/core'
import type { Provider } from '@angular/core'
import { getHiddenInputStyle, handleHiddenInputInvalid } from '@hamur/ui-core'
import type { TransferListActionName, TransferListSide } from '@hamur/ui-core'
import { getListboxHiddenInputs } from '@hamur/ui-dom/listbox'
import {
  TransferListFieldLink,
  isTransferListItemSelected,
  isTransferListListDisabled,
  isTransferListListReadOnly,
  transferListListPrimitive,
  transferListPrimitive,
  transferListShownOf,
  transferListSnapshotOf,
} from '@hamur/ui-dom/transfer-list-primitive'
import type {
  TransferListApi,
  TransferListListApi,
  TransferListListFlags,
  TransferListListView,
  TransferListOptions,
  TransferListView,
} from '@hamur/ui-dom/transfer-list-primitive'
import { createVirtualizerHost } from '@hamur/ui-dom/virtualizer-host'
import { applyProps, createAppliedProps, removeListeners } from '../internals/applyProps'
import { injectDirection } from '../internals/direction'
import { injectFieldContext } from '../internals/fieldContext'
import { injectFormContext } from '../internals/formContext'
import { hiddenInputType } from '../internals/hiddenInputs'
import { createBaseUiId, newKey } from '../internals/ids'
import { injectModel } from '../internals/instanceModel'
import { injectLabelable } from '../internals/labelable'
import { injectOptimistic } from '../internals/optimistic'
import { injectRoot, instanceOf, renderNow, tokenOf } from '../internals/primitive'
import type { PartHooks, Root } from '../internals/primitive'
import { plain } from '../internals/primitiveForm'
import { lazy, toRef } from '../internals/refs'
import { injectSlotElement } from '../internals/slotElement'
import { injectSsrState, markAdded } from '../internals/ssr'
import { injectTextControl } from '../internals/textControl'
import { injectNaming } from '../internals/tagParts'
import { useTransitionStatus } from '../internals/transition'
import { injectVirtualizerItem, provideVirtualizerHost } from '../internals/virtualizerHost'
import type { VirtualizerHostChannel } from '../internals/virtualizerHost'
import { FieldsetRoot } from '../fieldset/parts'
import { hasListeners } from '../segment-group/segmentGroupParts'
import { placeAfter } from '../tree/hiddenInputs'

interface Owner {
  [member: string]: any
}

/** What a Source or a Target tells the parts inside it. */
export interface TransferListSideContext {
  side: TransferListSide
  listId: string
  emptyId: string
  labelId: string
}

export const TRANSFER_LIST_SIDE = new InjectionToken<TransferListSideContext>(
  'BaseUiTransferListSide',
)

/** What an Item tells the parts inside it. */
export interface TransferListItemContext {
  value: () => unknown
}

export const TRANSFER_LIST_ITEM = new InjectionToken<TransferListItemContext>(
  'BaseUiTransferListItem',
)

const OUTSIDE: TransferListSideContext = {
  side: 'source',
  listId: '',
  emptyId: '',
  labelId: '',
}

const apiOf = (root: Root) => instanceOf(root).api as unknown as TransferListApi

/** The side a part is in; outside a Source or a Target it warns and acts as the available one. */
function injectSide(root: Root, part: string): TransferListSideContext {
  const context = inject(TRANSFER_LIST_SIDE, { optional: true })
  if (context) return context
  if (!injectSsrState().server) {
    afterNextRender(() => apiOf(root).controller.warnPartOutsideSide(part))
  }
  return OUTSIDE
}

export const provideTransferListSide: Provider = {
  provide: TRANSFER_LIST_SIDE,
  useFactory: () => ({}) as TransferListSideContext,
}

function injectSideOf(side: TransferListSide): PartHooks {
  const root = injectRoot(transferListPrimitive)
  Object.assign(inject(TRANSFER_LIST_SIDE), {
    side,
    listId: createBaseUiId(),
    emptyId: createBaseUiId(),
    labelId: createBaseUiId(),
  } satisfies TransferListSideContext)
  return { root }
}

export const injectTransferListSource = (_owner?: object) => injectSideOf('source')
export const injectTransferListTarget = (_owner?: object) => injectSideOf('target')

/** The Label's id is the author's, else the side's: it names the side's List. */
export function injectTransferListLabel(owner: Owner): PartHooks {
  const root = injectRoot(transferListPrimitive)
  const { side, labelId } = injectSide(root, 'Label')
  const key = newKey()
  return {
    root,
    props: () => ({ key, side }),
    attrs: () => ({ id: (owner.id() as string | undefined) ?? (labelId || undefined) }),
  }
}

export function injectTransferListEmpty(_owner?: object): PartHooks {
  const root = injectRoot(transferListPrimitive)
  const { side, emptyId } = injectSide(root, 'Empty')
  const key = newKey()
  return { root, props: () => ({ key, side, emptyId: emptyId || undefined }) }
}

/** The Filter's text follows its query (`injectTextControl`), and its id is the author's, else generated. */
export function injectTransferListFilter(owner: Owner): PartHooks {
  const root = injectRoot(transferListPrimitive)
  const { side, listId } = injectSide(root, 'Filter')
  const key = newKey()
  const generated = createBaseUiId()
  const props = () => ({
    key,
    side,
    listId: listId || undefined,
    value: owner.value() as string | undefined,
    defaultValue: owner.defaultValue() as string | undefined,
    onValueChange: (value: string, details: unknown) => owner.valueChange.emit({ value, details }),
  })
  return {
    root,
    props,
    attrs: () => {
      const disabled = owner.disabled() as boolean | undefined
      const id = (owner.id() as string | undefined) ?? generated
      return disabled === undefined ? { id } : { id, disabled: disabled ? '' : undefined }
    },
    ...injectTextControl(
      root,
      (instance) => instance.part('filter' as never, props()) as never,
      props,
      renderNow(inject(ApplicationRef)),
    ),
  }
}

export function injectTransferListAction(owner: Owner): PartHooks {
  const root = injectRoot(transferListPrimitive)
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const naming = injectNaming(host)
  const key = newKey()
  const applicable = injectModel(
    root,
    (state, options) =>
      transferListSnapshotOf(state as TransferListView, options as TransferListOptions).applicable[
        owner.action() as TransferListActionName
      ],
  )
  // A wrapper on the same element (Toolbar.Button) binds `aria-disabled` too: the Action's own
  // value (`pressable`'s, from whether the action applies) wins, as React's internal prop does.
  if (!injectSsrState().server) {
    afterEveryRender(() => {
      const disabled = !untracked(applicable).value
      const native = untracked(owner.nativeButton) !== false
      const focusable = untracked(owner.focusableWhenDisabled) !== false
      const next = native ? (focusable ? String(disabled) : null) : disabled ? 'true' : null
      if (host.getAttribute('aria-disabled') === next) return
      if (next === null) host.removeAttribute('aria-disabled')
      else host.setAttribute('aria-disabled', next)
    })
  }
  return { root, props: (authored) => ({ key, ...naming(authored) }) }
}

type HiddenInputs = ReturnType<typeof getListboxHiddenInputs>

const placers = new WeakMap<HTMLElement, () => void>()

/** The Root's last children: the hidden inputs and the status region. Runs once its content exists. */
export function placeTransferListInputs(host: HTMLElement) {
  placers.get(host)?.()
}

/**
 * The Root is its Field's control (`TransferListFieldLink`). One hidden input per chosen item, the
 * validation input and the status region are its last children, in that order.
 */
export function injectTransferListRoot(owner: Owner): PartHooks {
  const root = injectRoot(transferListPrimitive)
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const renderer = inject(Renderer2)
  const direction = injectDirection()
  const fieldContext = injectFieldContext()
  const own = plain(fieldContext)
  const field = new Proxy(own, { get: (_, key) => own[key === 'name' ? 'nameProp' : key] })
  const form = injectFormContext()
  const labelable = injectLabelable()
  const scope = labelable.provided ? plain(labelable) : { ...plain(labelable) }
  const fieldset = inject(FieldsetRoot, { optional: true })
  const model = injectModel(root, (state, options) => {
    const view = state as TransferListView
    const current = options as TransferListOptions
    void [view.snapshot, view.queries, view.field]
    return {
      value: view.value,
      name: current.name,
      required: current.required,
      readOnly: current.readOnly,
      itemToStringValue: current.itemToStringValue ?? String,
      disabled: Boolean(view.field.disabled || current.disabled),
    }
  })
  const id = computed(() => (owner.id() as string | undefined) ?? root.id)
  const input = computed(() => ({
    id: id(),
    field,
    form,
    labelable: scope,
    scope: undefined,
    legendId: fieldset?.legendId(),
  }))
  const link = lazy(() => new TransferListFieldLink(instanceOf(root)))
  effect(() => {
    link().write(input())
    untracked(() => root.revision.update((count) => count + 1))
  })
  afterRenderEffect(() => {
    const next = input()
    void model()
    void root.options!()
    link().sync(next)
    untracked(() => apiOf(root).sync())
  })

  const name = computed(() => fieldContext.name() ?? model().value.name)
  const disabled = computed(() => Boolean(fieldContext.disabled()) || model().value.disabled)
  const hidden = computed<HiddenInputs>(() => {
    const { value, required, itemToStringValue } = model().value
    return getListboxHiddenInputs({
      value,
      multiple: true,
      name: name(),
      id: id(),
      required,
      itemToStringValue,
    })
  })

  const status = injectSlotElement(root, 'status', 'div')
  const shared = markAdded(renderer.createElement('input') as HTMLInputElement)
  const entries: HTMLInputElement[] = []
  const applied = createAppliedProps()
  let placed = false
  const placeEntries = () => {
    if (!placed) return
    let previous: Node = shared
    for (let index = entries.length - 1; index >= 0; index -= 1) {
      const element = entries[index]!
      if (element.nextSibling !== previous) host.insertBefore(element, previous)
      previous = element
    }
  }
  placers.set(host, () => {
    host.appendChild(shared)
    host.appendChild(markAdded(status.element))
    placed = true
    placeEntries()
  })
  fieldContext.validation.inputRef.current = shared
  effect(() => {
    const { input: sharedProps } = hidden()
    const isDisabled = disabled()
    const names = name()
    const inputRef = owner.inputRef()
    const props = {
      ...fieldContext.validation.getValidationProps(isDisabled, {
        onFocus: () => apiOf(root).focusSourceTabStop(),
        onInput: (event: Event) => {
          const target = event.currentTarget as HTMLInputElement
          if (target.value !== sharedProps.value) target.value = sharedProps.value
        },
      }),
      ...sharedProps,
      form: owner.form(),
      type: hiddenInputType(
        fieldContext.provided,
        names,
        undefined,
        model().value.required,
        inputRef,
      ),
      disabled: isDisabled,
      readOnly: model().value.readOnly,
      style: getHiddenInputStyle(names),
      onInvalid: handleHiddenInputInvalid,
      tabIndex: -1,
      'aria-hidden': true,
    }
    untracked(() => {
      applyProps(shared, props, applied)
      // React renders a controlled input's empty value as an attribute.
      if (props.value === '' && !shared.hasAttribute('value')) shared.setAttribute('value', '')
      toRef(inputRef)?.set(shared)
    })
  })
  effect(() => {
    const wanted = hidden().entries
    const formId = owner.form() as string | undefined
    const isDisabled = disabled()
    untracked(() => {
      while (entries.length > wanted.length) entries.pop()!.remove()
      wanted.forEach((entry, index) => {
        let element = entries[index]
        if (!element) {
          element = markAdded(renderer.createElement('input') as HTMLInputElement)
          element.type = 'hidden'
          entries.push(element)
        }
        element.name = entry.name
        element.value = entry.value
        element.disabled = isDisabled
        if (formId) element.setAttribute('form', formId)
        else element.removeAttribute('form')
      })
      placeEntries()
    })
  })
  inject(DestroyRef).onDestroy(() => {
    placers.delete(host)
    removeListeners(shared, applied)
    if (fieldContext.validation.inputRef.current === shared) {
      fieldContext.validation.inputRef.current = null
    }
    shared.remove()
    for (const element of entries) element.remove()
  })

  return {
    root,
    ownField: true,
    late: true,
    options: () => ({
      direction: direction(),
      hasValueChangeHandler: hasListeners(owner.valueChange),
      itemToStringLabel: owner.itemToStringLabel(),
      itemToStringValue: owner.itemToStringValue(),
      isItemEqualToValue: owner.isItemEqualToValue(),
      isItemDisabled: owner.isItemDisabled(),
      filter: owner.filter(),
    }),
  }
}

/** The List's controller-facing items, which the template renders an Item for. */
export function injectTransferListShown() {
  const shown = injectModel(inject(tokenOf(transferListListPrimitive)), (state, options) =>
    transferListShownOf(state as TransferListListView, options as TransferListListFlags),
  )
  return computed(() => shown().value as readonly any[])
}

/** The Virtualizer host a `Virtualizer` among a List's items registers with. */
export const provideTransferListVirtualizerHost: Provider[] = provideVirtualizerHost(() => {
  const root = inject(tokenOf(transferListListPrimitive))
  const shown = injectModel(root, (state, options) =>
    transferListShownOf(state as TransferListListView, options as TransferListListFlags),
  )
  let host: ReturnType<typeof createVirtualizerHost> | undefined
  return {
    get host() {
      return (host ??= createVirtualizerHost({
        componentName: 'TransferList',
        itemAria: 'set',
        registry: (instanceOf(root).api as unknown as TransferListListApi).virtualizer,
      }))
    },
    state: computed(() => ({
      collection: shown().value as never,
      groups: null,
      activeItem: null,
      columns: null,
    })),
  } satisfies VirtualizerHostChannel
})

/**
 * A List is a listbox of its own (`transferListListPrimitive`) on its side of the Root, which
 * gives it its instance. A hidden input follows it, as a Listbox renders one.
 */
export function injectTransferListList(owner: Owner): PartHooks {
  const root = injectRoot(transferListListPrimitive)
  const parent = injectRoot(transferListPrimitive)
  const { side, listId, emptyId } = injectSide(parent, 'List')
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const renderer = inject(Renderer2)
  const optimistic = injectOptimistic(root, owner, 'selection', 'value')
  const flags = injectModel(root, (state) => ({
    disabled: isTransferListListDisabled(state as TransferListListView),
    readOnly: isTransferListListReadOnly(state as TransferListListView),
  }))

  const input = markAdded(renderer.createElement('input') as HTMLInputElement)
  const applied = createAppliedProps()
  const inputId = listId || root.id
  const hidden = getListboxHiddenInputs({
    value: [],
    multiple: true,
    name: undefined,
    id: inputId,
    required: false,
    itemToStringValue: undefined,
  })
  effect(() => {
    const { disabled, readOnly } = flags().value
    const props = {
      ...hidden.input,
      type: 'hidden',
      disabled,
      readOnly,
      style: getHiddenInputStyle(undefined),
      tabIndex: -1,
      'aria-hidden': true,
    }
    untracked(() => {
      if (!placeAfter(host, input)) return
      applyProps(input, props, applied)
      if (!input.hasAttribute('value')) input.setAttribute('value', '')
    })
  })
  inject(DestroyRef).onDestroy(() => {
    removeListeners(input, applied)
    input.remove()
  })

  return {
    root,
    options: () => ({
      ...optimistic(),
      root: instanceOf(parent),
      side,
      listId: listId || undefined,
      emptyId: emptyId || undefined,
      hasSelectionChangeHandler: hasListeners(owner.selectionChange),
      onHighlightChange: (next: unknown) => owner.highlightChange.emit(next),
    }),
  }
}

export const provideTransferListItem: Provider = {
  provide: TRANSFER_LIST_ITEM,
  useFactory: () => ({}) as TransferListItemContext,
}

export function injectTransferListItem(owner: Owner): PartHooks {
  const root = injectRoot(transferListListPrimitive)
  const row = injectVirtualizerItem()
  const key = newKey()
  Object.assign(inject(TRANSFER_LIST_ITEM), {
    value: () => owner.value(),
  } satisfies TransferListItemContext)
  return { root, props: () => ({ key, index: owner.index() ?? row?.().index }) }
}

/** The indicator keeps its element until its exit animation ends. */
export function injectTransferListItemIndicator(owner: Owner): PartHooks {
  const root = injectRoot(transferListListPrimitive)
  const item = inject(TRANSFER_LIST_ITEM)
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const selected = injectModel(root, (state) =>
    isTransferListItemSelected(state as TransferListListView, item.value()),
  )
  const { mounted, transitionStatus } = useTransitionStatus(
    () => selected().value,
    () => host,
  )
  return {
    root,
    props: () => ({
      value: item.value(),
      keepMounted: Boolean(owner.keepMounted()) || mounted(),
      transitionStatus: transitionStatus(),
    }),
  }
}
