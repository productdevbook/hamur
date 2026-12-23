import {
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  afterRenderEffect,
  booleanAttribute,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core'
import type { Provider, Signal, Type } from '@angular/core'
import {
  flattenLeafItems,
  getDefaultLabelId,
  getHiddenInputStyle,
  handleHiddenInputInvalid,
  hasComboboxValue,
  hasNullItemLabel,
  isGroupedItems,
  resolveSelectedLabel,
  resolveSelectedLabels,
  stringifyAsValue,
} from '@hamur/ui-core'
import { trackFormControl } from '@hamur/ui-core/form-controls'
import { handleLabelInteraction } from '@hamur/ui-dom'
import { autocompleteKind } from '@hamur/ui-dom/autocomplete'
import {
  ComboboxFieldLink,
  comboboxKind,
  comboboxPrimitive,
} from '@hamur/ui-dom/combobox-primitive'
import type { ComboboxKind } from '@hamur/ui-dom/combobox-primitive'
import type { ComboboxRuntime } from '@hamur/ui-dom/popups/comboboxRuntime'
import { createVirtualizerHost, getVirtualizerValueKey } from '@hamur/ui-dom/virtualizer-host'
import { applyProps, createAppliedProps, removeListeners } from '../internals/applyProps'
import { useContent } from '../internals/content'
import { replaceChildNodes } from '../internals/dom'
import { useEffectOn } from '../internals/effects'
import { injectFieldContext } from '../internals/fieldContext'
import { injectFormContext } from '../internals/formContext'
import { hiddenInputType, injectHiddenInputs } from '../internals/hiddenInputs'
import { createBaseUiId } from '../internals/ids'
import { injectLabelable } from '../internals/labelable'
import { useLabelableId, useRegisteredLabelId } from '../internals/labelableHooks'
import { useInitialLiveRegionTextMutation } from '../internals/liveRegion'
import { derived, evaluation, injectRoot, instanceOf, tokenOf } from '../internals/primitive'
import type { PartHooks, Root } from '../internals/primitive'
import { injectDefaultInputs } from '../internals/defaultInputs'
import { POPUP_POSITIONER } from '../internals/primitive-popup'
import { plain } from '../internals/primitiveForm'
import { injectSsrState } from '../internals/ssr'
import { useTransitionStatus } from '../internals/transition'
import { injectVirtualizerItem, provideVirtualizerHost } from '../internals/virtualizerHost'
import {
  COMBOBOX_CHIP,
  COMBOBOX_GROUP,
  COMBOBOX_GROUP_COLLECTION,
  COMBOBOX_ITEM,
  COMBOBOX_ROOT,
} from './context'
import {
  COMBOBOX_ROW,
  injectComboboxChipContext,
  injectComboboxGroupContext,
  injectComboboxItemContext,
  provideComboboxRootContext,
} from './context'
import type { ComboboxGroupContext, ComboboxItemContext } from './context'
import { injectOptimistic } from '../internals/optimistic'

type Owner = { [member: string]: any }
type Props = Record<string, any>
type Update = string | undefined | ((current: string | undefined) => string | undefined)

export const toOptionalBoolean = (value: unknown) =>
  value === undefined ? undefined : booleanAttribute(value)

/** `autoHighlight` accepts `'always'` and `'input-change'`; any other value is a boolean attribute. */
export const toAutoHighlight = (value: unknown): boolean | 'always' | 'input-change' =>
  value === 'always' || value === 'input-change' ? value : booleanAttribute(value)

export const toOptionalAutoHighlight = (value: unknown): boolean | 'always' | undefined =>
  value === undefined ? undefined : value === 'always' ? 'always' : booleanAttribute(value)

const NONE: Props = {}

/** The inputs of `AutocompleteRoot` that a wrapping directive can give a default. */
export interface AutocompleteRootDefaultInputs {
  open?: boolean
  inline?: boolean
  autoHighlight?: boolean | 'always'
}

export const injectAutocompleteDefaultInputs = (owner: Owner) =>
  injectDefaultInputs<AutocompleteRootDefaultInputs>(owner.constructor as Type<unknown>)

/** The text of the control that labels and names it: the Virtualizer host of the list. */
export const provideComboboxRoot: Provider[] = [
  provideComboboxRootContext,
  ...provideVirtualizerHost(() => {
    const root = inject(tokenOf(comboboxPrimitive))
    const context = inject(COMBOBOX_ROOT)
    let host: ReturnType<typeof createVirtualizerHost> | undefined
    return {
      get host() {
        return (host ??= createVirtualizerHost({
          componentName:
            instanceOf(root).primitive.name === 'autocomplete' ? 'Autocomplete' : 'Combobox',
          itemAria: 'set',
          registry: (instanceOf(root).api as unknown as ComboboxRuntime).virtualizer,
          getItemKey: (item: unknown, index: number) => getVirtualizerValueKey(item, index),
        }))
      },
      state: computed(() => {
        const filtered = context.filteredItems()
        const grouped = isGroupedItems(filtered as never)
        return {
          collection: (grouped ? flattenLeafItems<any>(filtered as never) : filtered) as never,
          groups: (grouped ? filtered : null) as never,
          activeItem: null,
          columns: null,
        }
      }),
    }
  }),
]

/**
 * The root links the control to its Field (`ComboboxFieldLink`), renders the hidden inputs a form
 * reads and autofills, and keeps the controlled values optimistic.
 */
export function injectKindRoot(
  owner: Owner,
  kind: ComboboxKind,
  extra: () => Props,
  given: () => unknown = () => owner.inputRef() as unknown,
  settleAfterRead = false,
  inside = false,
): PartHooks {
  const root = injectRoot(comboboxPrimitive)
  const host = inject<ElementRef<Node>>(ElementRef).nativeElement
  const fieldContext = injectFieldContext()
  const field = plain(fieldContext)
  const form = injectFormContext()
  const labelable = injectLabelable()
  const options = () => root.options!() as Props
  const api = () => instanceOf(root).api as unknown as ComboboxRuntime
  const id = useLabelableId({ id: () => owner.id() })
  const name = computed(() => fieldContext.name() ?? (owner.name() as string | undefined))
  const disabled = computed(() => Boolean(fieldContext.disabled()) || Boolean(options().disabled))
  const none = kind.selectionMode(NONE) === 'none'

  const view = derived(root, (instance, tracker) => {
    const seen = instance.view(tracker) as unknown as { state: Props; options: Props }
    const selected = kind.selected(seen.state as never, seen.options)
    return {
      selected,
      value: none ? kind.input(seen.state as never, seen.options) : selected,
      multiple: kind.selectionMode(seen.options) === 'multiple',
    }
  })
  const current = computed(() => view().value)
  const input = computed(() => ({
    id: id(),
    field,
    form,
    labelable: labelable.provided ? plain(labelable) : { ...plain(labelable) },
    scope: undefined,
    disabled: owner.disabled(),
  }))
  let linked: ComboboxFieldLink | undefined
  const link = () => (linked ??= new ComboboxFieldLink(instanceOf(root), kind))
  const context = inject(COMBOBOX_ROOT)
  effect(() => {
    link().write(input() as never)
    untracked(() => context.ready.set(true))
  })
  afterRenderEffect(() => {
    const next = input()
    void current().value
    link().sync(next as never)
  })
  if (!settleAfterRead) afterNextRender(() => api().commit())

  const hidden = evaluation(
    root,
    'hiddenInput',
    computed(() => NONE),
  )
  const autofill = (event: Event) => api().rootController.handleAutofill(event)
  const { server } = injectSsrState()
  let unbind: (() => void) | undefined
  const bindHidden = (element: HTMLInputElement | null) => {
    unbind?.()
    unbind = undefined
    if (element) {
      const stop = api().bindHiddenInput(element)
      const untrack = server ? undefined : trackFormControl(instanceOf(root), element)
      unbind = () => {
        untrack?.()
        stop()
      }
    }
    const ref = given() as { current?: unknown } | ((value: unknown) => void) | null | undefined
    if (typeof ref === 'function') ref(element)
    else if (ref && typeof ref === 'object') ref.current = element
  }
  inject(DestroyRef).onDestroy(() => unbind?.())
  injectHiddenInputs({
    host,
    inside,
    form: () => options().form,
    disabled,
    inputRef: () => bindHidden,
    entries: () => {
      const selected = current().selected
      if (!current().multiple || !name() || !Array.isArray(selected)) return []
      return selected.map((entry) => {
        const text = stringifyAsValue(entry, options().itemToStringValue)
        return { key: text, name: name()!, value: text }
      })
    },
    props: () => {
      const attrs = hidden.attrs() as Record<string, string | undefined>
      const props: Props = {}
      for (const [key, value] of Object.entries(attrs)) {
        props[key] = value === '' && key !== 'value' ? true : value
      }
      return {
        ...fieldContext.validation.getValidationProps(disabled(), {
          onFocus: () => api().focusControl(),
        }),
        ...props,
        type: hiddenInputType(
          fieldContext.provided,
          name(),
          options().autoComplete,
          Boolean(options().required),
          given(),
        ),
        style: getHiddenInputStyle(name()),
        onInput: autofill,
        onChange: autofill,
        onInvalid: handleHiddenInputInvalid,
      }
    },
  })

  const optimistic =
    kind.selectionMode(NONE) === 'none'
      ? [injectOptimistic(root, owner, 'value')]
      : [
          injectOptimistic(root, owner, 'value'),
          injectOptimistic(root, owner, 'inputValue', 'value'),
        ]
  const renderer = injectKindRenderer(root, settleAfterRead)
  return {
    options: () => ({
      ...Object.assign({}, ...optimistic.map((entry) => entry())),
      id: id(),
      name: name(),
      itemToStringLabel: owner.itemToStringLabel?.(),
      itemToStringValue: owner.itemToStringValue?.(),
      isItemEqualToValue: owner.isItemEqualToValue?.(),
      isItemDisabled: owner.isItemDisabled?.(),
      ...extra(),
      renderer,
    }),
  }
}

/**
 * The renderer a combobox kind's runtime reads: whether a render is in progress, which holds its
 * effects, and the commit after each render.
 */
export function injectKindRenderer(root: Root, settleAfterRead = false): Props {
  const api = () => instanceOf(root).api as unknown as ComboboxRuntime
  const options = () => root.options!() as Props
  const injector = inject(Injector)
  // The first render counts as rendering until the read phase, after the parts bound: a kind that
  // checks its parts in `setup` sees them (nothing on a server, which never renders again).
  let rendering = settleAfterRead
  const scope = inject(DestroyRef)
  if (settleAfterRead) {
    afterNextRender(
      {
        read: () => {
          rendering = false
          api().commit()
        },
      },
      { injector },
    )
  }
  let fromOptions = false
  let openAtBegin = false
  const renderer: Props = {
    rendering: () => rendering,
    // An event's close keeps the effects that read the list before its items unmount.
    get holdEffects() {
      return fromOptions || openAtBegin || Boolean(options().inline)
    },
    flushSync: (fn: () => void, render: () => void) => {
      const was = rendering
      rendering = true
      try {
        fn()
        render()
      } finally {
        rendering = was
      }
      if (!was) api().commit()
    },
    defer: (fn: () => void) =>
      queueMicrotask(() => scope.destroyed || afterNextRender({ read: fn }, { injector })),
  }
  const begin = (event?: Event) => {
    if (
      (instanceOf(root).state as Props).open &&
      (event as KeyboardEvent | undefined)?.key !== 'Escape'
    ) {
      openAtBegin = true
    }
    if (rendering) return
    rendering = true
    afterNextRender(
      {
        read: () => {
          rendering = false
          fromOptions = false
          openAtBegin = false
          api().commit()
        },
      },
      { injector },
    )
  }
  renderer.begin = begin
  effect(() => {
    root.options!()
    untracked(() => {
      fromOptions ||= !rendering
      begin()
    })
  })
  return renderer
}

export function injectComboboxRoot(owner: Owner): PartHooks {
  return injectKindRoot(owner, comboboxKind, () => ({}))
}

/** The Autocomplete root: its input value is `value`, and a wrapping directive can give defaults. */
export function injectAutocompleteRoot(owner: Owner): PartHooks {
  const defaults = injectAutocompleteDefaultInputs(owner)
  return injectKindRoot(owner, autocompleteKind, () => ({
    open: owner.open() ?? defaults.open,
    inline: owner.inline() ?? defaults.inline ?? false,
    autoHighlight: owner.autoHighlight() ?? defaults.autoHighlight ?? false,
    itemToStringLabel: owner.itemToStringValue(),
    itemToStringValue: owner.itemToStringValue(),
  }))
}

/**
 * The input shows the text the combobox holds: its value is the element's property, written when
 * the text changes and again after an event that did not change it.
 */
export function injectComboboxInput(owner: Owner): PartHooks {
  const root = injectRoot(comboboxPrimitive)
  const host = inject<ElementRef<HTMLInputElement>>(ElementRef).nativeElement
  const labelable = injectLabelable()
  const insidePopup = Boolean(inject(POPUP_POSITIONER, { optional: true }))
  const generated = createBaseUiId()
  const id = computed(
    () => owner.id() ?? (insidePopup ? undefined : (root.options!() as Props).id) ?? generated,
  )
  const text = derived(root, (instance, tracker) =>
    String((instance.view(tracker).state as Props).inputText ?? ''),
  )
  const show = () => {
    const current = String((instanceOf(root).state as Props).inputText ?? '')
    if (host.value !== current) host.value = current
  }
  effect(() => {
    void text().value
    untracked(show)
  })
  return {
    attrs: () => ({ id: id() }),
    props: () => ({ insidePopup, fieldLabelId: labelable.labelId() }),
    bound: (instance, node) => {
      const element = node as HTMLInputElement
      const resync = () => queueMicrotask(show)
      element.addEventListener('input', resync)
      const stop = instance.watch((tracker) => {
        const next = String((instance.view(tracker).state as Props).inputText ?? '')
        if (element.value !== next) element.value = next
      })
      const parent = element.parentElement
      const watch = parent
        ? new MutationObserver((records) => {
            const dismiss = parent.querySelector(':scope > span[aria-label="Dismiss"]')
            const first =
              dismiss &&
              records
                .flatMap((record) => [...record.addedNodes])
                .find(
                  (node) =>
                    node instanceof Element &&
                    node !== dismiss &&
                    node.compareDocumentPosition(dismiss) & Node.DOCUMENT_POSITION_FOLLOWING,
                )
            if (first) parent.insertBefore(dismiss, first)
          })
        : undefined
      watch?.observe(parent!, { childList: true })
      return () => {
        stop()
        watch?.disconnect()
        element.removeEventListener('input', resync)
      }
    },
  }
}

/** The trigger is the Field's control while the input is inside the popup. */
export function injectComboboxTrigger(owner: Owner): PartHooks {
  const root = injectRoot(comboboxPrimitive)
  const labelable = injectLabelable()
  const inside = derived(root, (instance, tracker) =>
    Boolean((instance.view(tracker).state as Props).inputInsidePopup),
  )
  useLabelableId({ id: () => (inside().value ? owner.id() : undefined) })
  return {
    attrs: () => ({
      id: inside().value ? (owner.id() ?? (root.options!() as Props).id) : owner.id(),
    }),
    props: () => ({ fieldLabelId: labelable.labelId() }),
  }
}

/** The text of the selected value, or what the author wrote. */
export function useComboboxValue(owner: Owner, host: HTMLElement | Comment) {
  const root = injectRoot(comboboxPrimitive)
  const view = derived(root, (instance, tracker) => {
    const seen = instance.view(tracker) as unknown as { state: Props; options: Props }
    const none = instance.primitive.name === 'autocomplete'
    const value = none
      ? autocompleteKind.input(seen.state as never, seen.options)
      : comboboxKind.selected(seen.state as never, seen.options)
    const derivedItems = (instance.api as unknown as ComboboxRuntime).derived()
    return {
      none,
      value,
      items: seen.options.items,
      multiple: Boolean(seen.options.multiple),
      itemToStringLabel: derivedItems.itemToStringLabel,
    }
  })
  const content = computed(() => {
    const given = owner.children()
    const { none, value, items, multiple, itemToStringLabel } = view().value
    if (none) {
      return typeof given === 'function' ? given(String(value)) : (given ?? value)
    }
    const filled = hasComboboxValue(value, multiple ? 'multiple' : 'single')
    if (typeof given === 'function') return given(value)
    if (given != null) return given
    const placeholder = owner.placeholder?.()
    if (!filled && placeholder != null && !hasNullItemLabel(items)) return placeholder
    if (multiple && Array.isArray(value)) {
      return resolveSelectedLabels(value, items, itemToStringLabel).flatMap((label, index) =>
        index > 0 ? [', ', label] : [label],
      )
    }
    return resolveSelectedLabel(value, items, itemToStringLabel)
  })
  let hasOwnContent: boolean | undefined
  useContent(
    host,
    content,
    () => (hasOwnContent ??= host.childNodes.length === 0 || owner.children() != null) as boolean,
  )
  return computed(() => ({ value: view().value.value }))
}

/** An icon without content shows an arrow, on the server too. */
export function appendIconMark(host: HTMLElement) {
  if (host.childNodes.length === 0) host.textContent = '▼'
}

/** The label names the trigger: its id derives from the root's, and a press focuses the control. */
export function injectComboboxLabel(_owner?: object): PartHooks {
  const root = injectRoot(comboboxPrimitive)
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const labelable = injectLabelable()
  const options = () => root.options!() as Props
  const api = () => instanceOf(root).api as unknown as ComboboxRuntime
  const id = useRegisteredLabelId(
    () => getDefaultLabelId(options().id),
    (update) => {
      if (labelable.provided) labelable.labelId.set(update(untracked(labelable.labelId)))
      api().setLabelId(update((api().store.state as Props).labelId))
    },
  )
  if (process.env.NODE_ENV !== 'production') {
    const inside = derived(root, (instance, tracker) =>
      Boolean((instance.view(tracker).state as Props).inputInsidePopup),
    )
    useEffectOn(
      () => [inside().value],
      () => {
        if (!(api().store.state as Props).inputElement || untracked(inside).value) return
        console.error(
          'Base UI: <Combobox.Label> labels <Combobox.Trigger> only. ' +
            'When <Combobox.Input> is the form control, use a native <label> or <Field.Label> instead.',
        )
      },
    )
  }
  const applied = createAppliedProps()
  effect(() => {
    const props = {
      id: id(),
      onClick: (event: MouseEvent) =>
        handleLabelInteraction(event, {
          nativeLabel: false,
          controlId:
            untracked(labelable.controlId) ??
            (api().store.state as Props).triggerElement?.id ??
            ((api().store.state as Props).inputInsidePopup ? options().id : undefined),
        }),
      onPointerDown: (event: PointerEvent) => event.preventDefault(),
    }
    untracked(() => applyProps(host, props, applied))
  })
  inject(DestroyRef).onDestroy(() => removeListeners(host, applied))
  return {}
}

/** The list renders its function `children` for each filtered item (the closed template). */
export function injectComboboxList(owner: Owner): PartHooks {
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const { filteredItems } = inject(COMBOBOX_ROOT)
  useContent(
    host,
    computed(() => {
      const children = owner.children()
      return typeof children === 'function'
        ? filteredItems().map((item, index) => children(item, index))
        : children
    }),
    () => owner.children() != null,
  )
  return {}
}

/** The content of an Empty is in the element only while the list is empty. */
export function injectComboboxEmpty(_owner?: object): PartHooks {
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const { filteredItems } = inject(COMBOBOX_ROOT)
  const empty = computed(() => filteredItems().length === 0)
  let saved: Node[] | undefined
  effect(() => {
    const isEmpty = empty()
    untracked(() => {
      saved ??= Array.from(host.childNodes)
      if (isEmpty) {
        if (host.childNodes.length === 0) replaceChildNodes(host, ...saved)
      } else {
        replaceChildNodes(host)
      }
    })
  })
  useInitialLiveRegionTextMutation(host)
  return {}
}

export function injectComboboxStatus(_owner?: object): PartHooks {
  useInitialLiveRegionTextMutation(inject<ElementRef<HTMLElement>>(ElementRef).nativeElement)
  return {}
}

export const provideComboboxItemContext: Provider = {
  provide: COMBOBOX_ITEM,
  useFactory: () => ({}) as ComboboxItemContext,
}

export function injectComboboxItem(owner: Owner): PartHooks {
  const row = injectVirtualizerItem()
  const isRow = inject(COMBOBOX_ROW, { optional: true }) === true
  Object.assign(inject(COMBOBOX_ITEM), {
    value: computed(() => owner.value()),
    selected: computed(() => owner.state().selected),
    highlighted: computed(() => owner.state().highlighted),
    disabled: computed(() => owner.state().disabled),
  } satisfies ComboboxItemContext)
  return {
    props: () => ({ index: owner.index() ?? row?.().index, isRow }),
    attrs: () => {
      const { 'aria-posinset': position, 'aria-setsize': size } = (row?.().elementProps ??
        NONE) as Props
      return {
        'aria-posinset': position == null ? undefined : String(position),
        'aria-setsize': size == null ? undefined : String(size),
      }
    },
  }
}

/** The indicator keeps its element until its exit animation ends. */
export function injectComboboxItemIndicator(owner: Owner): PartHooks {
  const item = injectComboboxItemContext()
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const { mounted, transitionStatus } = useTransitionStatus(
    () => item.selected(),
    () => host,
  )
  return {
    props: () => ({
      value: item.value(),
      keepMounted: Boolean(owner.keepMounted()) || mounted(),
      transitionStatus: transitionStatus(),
    }),
  }
}

/** The check mark an indicator without content shows. */
export function appendCheckMark(host: HTMLElement) {
  if (host.childNodes.length === 0) host.textContent = '✔️'
}

/** The exit is the primitive's presence: the part stays until its animations end. */
export function injectComboboxClear(owner: Owner): PartHooks {
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const { transitionStatus } = useTransitionStatus(
    () => Boolean(owner.state().visible),
    () => host,
  )
  return {
    props: () => ({
      keepMounted: Boolean(owner.keepMounted()),
      transitionStatus: transitionStatus(),
    }),
  }
}

export function appendClearMark(host: HTMLElement) {
  if (host.childNodes.length === 0) host.textContent = 'x'
}

export const provideComboboxGroupContext: Provider[] = [
  {
    provide: COMBOBOX_GROUP,
    useFactory: () => {
      const labelId = signal<string | undefined>(undefined)
      return {
        labelId: labelId.asReadonly(),
        setLabelId(update: Update) {
          labelId.update((current) => (typeof update === 'function' ? update(current) : update))
        },
        items: signal(undefined).asReadonly(),
        bound: signal(false),
      } satisfies ComboboxGroupContext
    },
  },
  {
    provide: COMBOBOX_GROUP_COLLECTION,
    useFactory: () => {
      const group = inject(COMBOBOX_GROUP)
      return computed(() => (group.bound() ? (group.items() ?? null) : undefined))
    },
  },
]

export function injectComboboxGroup(owner: Owner): PartHooks {
  const context = inject(COMBOBOX_GROUP)
  Object.assign(context, { items: computed(() => owner.items()) })
  effect(() => {
    void owner.items()
    untracked(() => context.bound.set(true))
  })
  return { props: () => ({ labelId: context.labelId() }) }
}

/** The id of a group's label, which the group's `aria-labelledby` names. */
export function injectComboboxGroupLabelId(owner: Owner): Signal<string> {
  const { setLabelId } = injectComboboxGroupContext()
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

export const provideComboboxChipContext: Provider = { provide: COMBOBOX_CHIP, useValue: true }
export const provideComboboxRowContext: Provider = { provide: COMBOBOX_ROW, useValue: true }

export function injectComboboxChipRemove(_owner?: object): PartHooks {
  injectComboboxChipContext()
  return {}
}
