import {
  DestroyRef,
  ElementRef,
  InjectionToken,
  afterRenderEffect,
  booleanAttribute,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core'
import type { Provider, Signal } from '@angular/core'
import {
  getDefaultLabelId,
  getHiddenInputStyle,
  getSerializedSelectValue,
  handleHiddenInputInvalid,
  hasNullItemLabel,
  hasSelectedValue,
  isGroupedItems,
  resolveSelectedLabel,
  resolveSelectedLabels,
  stringifyAsValue,
} from '@hamur/ui-core'
import { handleLabelInteraction } from '@hamur/ui-dom'
import {
  SelectFieldLink,
  getSelectCollection,
  selectIconGlyph,
  selectPrimitive,
  selectValueOf,
} from '@hamur/ui-dom/select'
import type { SelectRuntime } from '@hamur/ui-dom/popups/selectRuntime'
import { createVirtualizerHost, getVirtualizerValueKey } from '@hamur/ui-dom/virtualizer-host'
import type { VirtualizerHost } from '@hamur/ui-dom/virtualizer-host'
import { applyProps, createAppliedProps, removeListeners } from '../internals/applyProps'
import { useContent } from '../internals/content'
import { injectFieldContext } from '../internals/fieldContext'
import { injectFormContext } from '../internals/formContext'
import { hiddenInputType, injectHiddenInputs } from '../internals/hiddenInputs'
import { createBaseUiId } from '../internals/ids'
import { injectLabelable } from '../internals/labelable'
import { useLabelableId, useRegisteredLabelId } from '../internals/labelableHooks'
import { useEffectOn } from '../internals/effects'
import { injectOptimistic } from '../internals/optimistic'
import { derived, injectRoot, instanceOf, tokenOf } from '../internals/primitive'
import type { PartHooks } from '../internals/primitive'
import { plain } from '../internals/primitiveForm'
import { useTransitionStatus } from '../internals/transition'
import { injectVirtualizerItem, provideVirtualizerHost } from '../internals/virtualizerHost'

import { SELECT_ROOT } from './context'
import type { SelectRootContext } from './context'

type Owner = { [member: string]: any }
type Update = string | undefined | ((current: string | undefined) => string | undefined)

export const toOptionalBoolean = (value: unknown) =>
  value === undefined ? undefined : booleanAttribute(value)

/** The root's id and the id of its label. */
export interface SelectIds {
  id: Signal<string | undefined>
  setLabelId(update: Update): void
}

export interface SelectItemContext {
  value: Signal<any>
  selected: Signal<boolean>
  highlighted: Signal<boolean>
  disabled: Signal<boolean>
}

export interface SelectGroupContext {
  labelId: Signal<string | undefined>
  setLabelId(update: Update): void
}

export const SELECT_IDS = new InjectionToken<SelectIds>('BaseUiSelectIds')
export const SELECT_ITEM = new InjectionToken<SelectItemContext>('BaseUiSelectItem')
export const SELECT_GROUP = new InjectionToken<SelectGroupContext>('BaseUiSelectGroup')

export const injectSelectRootContextValue = () => inject(SELECT_ROOT)
export const injectSelectItemContextValue = () => inject(SELECT_ITEM)
export const injectSelectGroupContextValue = () => inject(SELECT_GROUP)

export function injectSelectGroupContext() {
  const context = inject(SELECT_GROUP, { optional: true })
  if (context === null) {
    throw new Error(
      'Base UI: SelectGroupContext is missing. SelectGroup parts must be placed within <Select.Group>.',
    )
  }
  return context
}

export function injectSelectItemContext() {
  const context = inject(SELECT_ITEM, { optional: true })
  if (context === null) {
    throw new Error(
      'Base UI: SelectItemContext is missing. SelectItem parts must be placed within <Select.Item>.',
    )
  }
  return context
}

/** The Virtualizer host a `Virtualizer` among the list's children registers with. */
const provideSelectVirtualizerHost = provideVirtualizerHost(() => {
  const root = inject(tokenOf(selectPrimitive))
  let host: VirtualizerHost | undefined
  const items = () => (root.options?.() as { items?: unknown } | undefined)?.items
  return {
    // The instance is made from the inputs, which are bound after the items are created.
    get host() {
      return (host ??= createVirtualizerHost({
        componentName: 'Select',
        itemAria: 'set',
        registry: (instanceOf(root).api as unknown as SelectRuntime).virtualizer,
        getItemKey: (item: { value: unknown }, index: number) =>
          getVirtualizerValueKey(item.value, index),
      }))
    },
    state: computed(() => ({
      collection: getSelectCollection(items()) as never,
      groups: (Array.isArray(items()) && isGroupedItems(items() as never)
        ? items()
        : null) as never,
      activeItem: null,
      columns: null,
    })),
  }
})

const rootStateOf = (view: { options: object; state: object }) => {
  const options = view.options as Record<string, any>
  return {
    id: options.id as string | undefined,
    modal: options.modal ?? true,
    disabled: Boolean(options.disabled),
    open: Boolean((view.state as { open?: boolean }).open),
  }
}

export const provideSelectRoot: Provider[] = [
  { provide: SELECT_IDS, useFactory: () => ({}) as SelectIds },
  {
    provide: SELECT_ROOT,
    useFactory: (): SelectRootContext => {
      const root = inject(tokenOf(selectPrimitive))
      const instance = () => instanceOf(root)
      const api = () => instance().api as unknown as SelectRuntime
      return {
        store: {
          get state() {
            return rootStateOf(instance())
          },
          subscribe(listener) {
            let first = true
            return instance().watch((tracker) => {
              const state = rootStateOf(instance().view(tracker) as never)
              if (first) first = false
              else listener(state)
            })
          },
          setOpen: (open, details) => api().store.setOpen(open, details),
          get context() {
            return api().store.context
          },
        },
        selection: {
          get value() {
            return selectValueOf(instance().state as never, instance().options as never)
          },
          get multiple() {
            return Boolean((instance().options as { multiple?: boolean }).multiple)
          },
        },
      }
    },
  },
  ...provideSelectVirtualizerHost,
]

/**
 * The trigger is its Field's control (`SelectFieldLink`); the root renders the hidden inputs a
 * form reads and autofills.
 */
export function injectSelectRoot(owner: Owner): PartHooks {
  const root = injectRoot(selectPrimitive)
  const host = inject<ElementRef<Node>>(ElementRef).nativeElement
  const fieldContext = injectFieldContext()
  const own = plain(fieldContext)
  // A name a control registered would keep the select registered after the Field's own is removed.
  const field = new Proxy(own, { get: (_, key) => own[key === 'name' ? 'nameProp' : key] })
  const form = injectFormContext()
  const labelable = injectLabelable()
  const options = () => root.options!() as Record<string, any>
  const labelId = signal<string | undefined>(undefined)
  const id = useLabelableId({ id: () => options().id })
  Object.assign(inject(SELECT_IDS), {
    id,
    setLabelId: (update: Update) =>
      labelId.update((current) => (typeof update === 'function' ? update(current) : update)),
  } satisfies SelectIds)

  const api = () => instanceOf(root).api as unknown as SelectRuntime
  const view = derived(root, (instance, tracker) => {
    const seen = instance.view(tracker)
    return selectValueOf(seen.state as never, seen.options as never)
  })
  const value = computed(() => view().value)
  const scope = labelable.provided ? plain(labelable) : { ...plain(labelable) }
  const input = computed(() => ({
    id: id(),
    field,
    form,
    labelable: { ...scope, labelId: labelable.labelId() ?? labelId() },
    scope: undefined,
    disabled: options().disabled,
  }))
  let linked: SelectFieldLink | undefined
  const link = () => (linked ??= new SelectFieldLink(instanceOf(root)))
  effect(() => link().write(input() as never))
  afterRenderEffect(() => {
    const next = input()
    void value()
    link().sync(next as never)
  })

  const disabled = computed(() => Boolean(fieldContext.disabled()) || Boolean(options().disabled))
  const name = computed(() => fieldContext.name() ?? (options().name as string | undefined))
  const serialized = computed(() =>
    getSerializedSelectValue(value(), Boolean(options().multiple), options().itemToStringValue),
  )
  injectHiddenInputs({
    host,
    form: () => options().form,
    disabled,
    inputRef: () => owner.inputRef(),
    entries: () => {
      const current = value()
      if (!options().multiple || !name() || !Array.isArray(current)) return []
      return current.map((entry) => {
        const text = stringifyAsValue(entry, options().itemToStringValue)
        return { key: text, name: name()!, value: text }
      })
    },
    props: () => {
      const multiple = Boolean(options().multiple)
      const filled = hasSelectedValue(
        value(),
        multiple ? 'multiple' : 'single',
        options().itemToStringValue,
      )
      return {
        ...fieldContext.validation.getValidationProps(disabled(), {
          // Moves focus to the trigger when the hidden input is focused.
          onFocus: () => api().focusTrigger(),
          // The browser's autofill: the item whose value or text it names is selected.
          onInput: (event: Event) => {
            const hidden = event.currentTarget as HTMLInputElement
            const next = hidden.value
            const restore = () => {
              const text = untracked(serialized)
              if (hidden.value !== text) hidden.value = text
            }
            restore()
            if (event.defaultPrevented || untracked(disabled) || options().readOnly) return
            api().autofill(next, event)
          },
        }),
        id: multiple || name() == null ? `${id()}-hidden-input` : undefined,
        form: options().form,
        name: multiple ? undefined : name(),
        type: hiddenInputType(
          fieldContext.provided,
          name(),
          options().autoComplete,
          Boolean(options().required),
          owner.inputRef(),
        ),
        autoComplete: options().autoComplete,
        value: serialized(),
        disabled: disabled(),
        required: Boolean(options().required) && !(multiple && filled),
        readOnly: Boolean(options().readOnly),
        style: getHiddenInputStyle(name()),
        onInvalid: handleHiddenInputInvalid,
        tabIndex: -1,
        'aria-hidden': true,
      }
    },
  })

  const optimistic = injectOptimistic(root, owner, 'value')
  return {
    options: () => ({
      ...optimistic(),
      itemToStringLabel: owner.itemToStringLabel(),
      itemToStringValue: owner.itemToStringValue(),
      isItemEqualToValue: owner.isItemEqualToValue(),
      isItemDisabled: owner.isItemDisabled(),
    }),
  }
}

export const injectSelectCurrentValue = (owner: Owner) => {
  const root = injectRoot(selectPrimitive)
  const view = derived(root, (instance, tracker) => {
    const seen = instance.view(tracker)
    return selectValueOf(seen.state as never, seen.options as never)
  })
  void owner
  return computed(() => view().value)
}

/** The trigger registers its own `id` as the Field's control id. */
export function injectSelectTrigger(owner: Owner): PartHooks {
  injectRoot(selectPrimitive)
  useLabelableId({ id: () => owner.id() })
  return {}
}

/** The text of the selected item, or what the author wrote. */
export function injectSelectValue(owner: Owner): PartHooks {
  const root = injectRoot(selectPrimitive)
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const options = () => root.options!() as Record<string, any>
  const view = derived(root, (instance, tracker) => {
    const seen = instance.view(tracker)
    return selectValueOf(seen.state as never, seen.options as never)
  })
  const value = computed(() => view().value)
  const content = computed(() => {
    const given = owner.children()
    const placeholder = owner.placeholder()
    const current = value()
    const { items, itemToStringLabel, itemToStringValue, multiple } = options()
    const filled = hasSelectedValue(current, multiple ? 'multiple' : 'single', itemToStringValue)
    if (typeof given === 'function') return given(current)
    if (given != null) return given
    if (!filled && placeholder != null && !hasNullItemLabel(items)) return placeholder
    if (Array.isArray(current)) {
      return resolveSelectedLabels(current, items, itemToStringLabel).flatMap((label, index) =>
        index > 0 ? [', ', label] : [label],
      )
    }
    return resolveSelectedLabel(current, items, itemToStringLabel)
  })
  // Content written in the template replaces the text, as `children` does upstream.
  let hasOwnContent: boolean | undefined
  useContent(
    host,
    content,
    () => (hasOwnContent ??= host.childNodes.length === 0 || owner.children() != null) as boolean,
  )
  return {}
}

/** The icon shows an arrow unless it has content, on the server too. */
export function appendIconMark(host: HTMLElement) {
  if (host.childNodes.length === 0) {
    host.textContent = selectIconGlyph
  }
}

/** The label names the trigger: its id derives from the root's, and a press focuses the control. */
export function injectSelectLabel(_owner?: object): PartHooks {
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const ids = inject(SELECT_IDS)
  const labelable = injectLabelable()
  const id = useRegisteredLabelId(() => getDefaultLabelId(ids.id()), ids.setLabelId)
  const applied = createAppliedProps()
  effect(() => {
    const props = {
      id: id(),
      onClick: (event: MouseEvent) =>
        handleLabelInteraction(event, {
          nativeLabel: false,
          controlId: untracked(labelable.controlId) ?? untracked(ids.id),
        }),
      onPointerDown: (event: PointerEvent) => event.preventDefault(),
    }
    untracked(() => applyProps(host, props, applied))
  })
  inject(DestroyRef).onDestroy(() => removeListeners(host, applied))
  return {}
}

export function injectSelectItem(owner: Owner): PartHooks {
  const row = injectVirtualizerItem()
  Object.assign(inject(SELECT_ITEM), {
    value: computed(() => owner.value()),
    selected: computed(() => owner.state().selected),
    highlighted: computed(() => owner.state().highlighted),
    disabled: computed(() => owner.state().disabled),
  } satisfies SelectItemContext)
  return { props: () => ({ index: row?.().index }) }
}

/** An item's text needs its item: it reports the text to the item's registry. */
export function injectSelectItemText(_owner?: object): PartHooks {
  injectSelectItemContext()
  return {}
}

export const provideSelectItemContext: Provider = {
  provide: SELECT_ITEM,
  useFactory: () => ({}) as SelectItemContext,
}

/** The indicator keeps its element until its exit animation ends. */
export function injectSelectItemIndicator(owner: Owner): PartHooks {
  const item = injectSelectItemContext()
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const key = createBaseUiId()
  const { mounted, transitionStatus } = useTransitionStatus(
    () => item.selected(),
    () => host,
  )
  return {
    props: () => ({
      key,
      value: item.value(),
      keepMounted: Boolean(owner.keepMounted()) || mounted(),
      transitionStatus: transitionStatus(),
    }),
  }
}

/** The check mark an indicator without content shows. */
export function appendCheckMark(host: HTMLElement) {
  if (host.childNodes.length === 0) {
    host.textContent = '✔️'
  }
}

export const provideSelectGroupContext: Provider = {
  provide: SELECT_GROUP,
  useFactory: () => {
    const labelId = signal<string | undefined>(undefined)
    return {
      labelId: labelId.asReadonly(),
      setLabelId(update) {
        labelId.update((current) => (typeof update === 'function' ? update(current) : update))
      },
    } satisfies SelectGroupContext
  },
}

export function injectSelectGroup(_owner?: object): PartHooks {
  const { labelId } = inject(SELECT_GROUP)
  return { props: () => ({ labelId: labelId() }) }
}

/** The id of a group's label, which the group's `aria-labelledby` names. */
export function injectSelectGroupLabelId(owner: Owner): Signal<string> {
  const { setLabelId } = injectSelectGroupContext()
  const generated = createBaseUiId()
  const id = computed(() => owner.id() ?? generated)
  useEffectOn(
    () => [id()],
    () => {
      const current = id()
      setLabelId(current)
      return () => setLabelId((labelId) => (labelId === current ? undefined : labelId))
    },
  )
  return id
}

/** A scroll arrow shows while its direction can scroll, and keeps its element for its exit. */
export function injectSelectScrollArrow(owner: Owner): PartHooks {
  const root = injectRoot(selectPrimitive)
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  // An arrow that hides as the popup closes has no exit: it goes with the popup.
  const popupOpen = derived(root, (instance, tracker) =>
    Boolean((instance.view(tracker).state as { open?: boolean }).open),
  )
  const { mounted, transitionStatus } = useTransitionStatus(
    () => Boolean(owner.state().visible),
    () => host,
  )
  return {
    props: () => ({
      keepMounted: Boolean(owner.keepMounted()) || (popupOpen().value && mounted()),
      transitionStatus: popupOpen().value ? transitionStatus() : undefined,
    }),
  }
}

/** The arrow of a scroll arrow without content. */
const appendArrowMark = (mark: string) => (host: HTMLElement) => {
  if (host.childNodes.length === 0) host.textContent = mark
}
export const appendUpArrowMark = appendArrowMark('▲')
export const appendDownArrowMark = appendArrowMark('▼')
