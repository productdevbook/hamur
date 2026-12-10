import {
  DestroyRef,
  ElementRef,
  afterRenderEffect,
  booleanAttribute,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core'
import type { Provider, Signal } from '@angular/core'
import { defaultItemEquality, getHiddenInputStyle, handleHiddenInputInvalid } from '@hamur/ui-core'
import {
  ListboxFieldLink,
  ListboxNameCheck,
  getListboxHiddenInputs,
  listboxPrimitive,
  listboxValueOf,
} from '@hamur/ui-dom/listbox'
import type { ListboxApi, ListboxFlags, ListboxView } from '@hamur/ui-dom/listbox'
import { createVirtualizerHost } from '@hamur/ui-dom/virtualizer-host'
import type { VirtualizerHost } from '@hamur/ui-dom/virtualizer-host'
import { injectDirection } from '../internals/direction'
import { injectFieldContext } from '../internals/fieldContext'
import { injectFormContext } from '../internals/formContext'
import { hiddenInputType, injectHiddenInputs } from '../internals/hiddenInputs'
import { createBaseUiId } from '../internals/ids'
import { injectLabelable } from '../internals/labelable'
import { useEffectOn } from '../internals/effects'
import { injectOptimistic } from '../internals/optimistic'
import { derived, injectRoot, instanceOf, tokenOf } from '../internals/primitive'
import type { PartHooks } from '../internals/primitive'
import { plain } from '../internals/primitiveForm'
import { useTransitionStatus } from '../internals/transition'
import { injectVirtualizerItem, provideVirtualizerHost } from '../internals/virtualizerHost'
import { FieldsetRoot } from '../fieldset/parts'
import {
  LISTBOX,
  LISTBOX_GROUP,
  LISTBOX_ITEM,
  injectListboxGroupContext,
  injectListboxItemContext,
} from './context'
import type {
  ListboxContextValue,
  ListboxGroupContextValue,
  ListboxItemContextValue,
} from './context'

type Owner = { [member: string]: any }

export const toOptionalBoolean = (value: unknown) =>
  value === undefined ? undefined : booleanAttribute(value)

/** The Virtualizer host a `Virtualizer` among the list's children registers with. */
export const provideListboxVirtualizerHost: Provider[] = provideVirtualizerHost(() => {
  const root = inject(tokenOf(listboxPrimitive))
  let host: VirtualizerHost | undefined
  return {
    // The instance is made from the inputs, which are bound after the items are created.
    get host() {
      return (host ??= createVirtualizerHost({
        componentName: 'Listbox',
        itemAria: 'set',
        registry: (instanceOf(root).api as unknown as ListboxApi).virtualizer,
      }))
    },
    state: computed(() => ({
      collection: ((root.options?.() as { items?: readonly unknown[] } | undefined)?.items ??
        []) as never,
      groups: null,
      activeItem: null,
      columns: null,
    })),
  }
})

/** What the list shares with its items, filled by the Root's hook. */
export const provideListboxContext: Provider = {
  provide: LISTBOX,
  useFactory: () => ({}) as ListboxContextValue,
}

export const injectListboxContextValue = () => inject(LISTBOX)
export const injectListboxItemContextValue = () => inject(LISTBOX_ITEM)
export const injectListboxGroupContextValue = () => inject(LISTBOX_GROUP)

/** The list's engine, made from the options when first read. */
export function injectListboxController() {
  const root = inject(tokenOf(listboxPrimitive))
  return () => (instanceOf(root).api as unknown as ListboxApi).listbox
}

/**
 * The list is its Field's control (`ListboxFieldLink`); the hook renders the hidden inputs a form
 * reads and warns when the list has no accessible name.
 */
export function injectListboxRoot(owner: Owner): PartHooks {
  const root = injectRoot(listboxPrimitive)
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const own = plain(injectFieldContext())
  const fieldContext = injectFieldContext()
  // A name a control registered would keep the list registered after the Field's own is removed.
  const field = new Proxy(own, { get: (_, key) => own[key === 'name' ? 'nameProp' : key] })
  const form = injectFormContext()
  const labelable = injectLabelable()
  const fieldset = inject(FieldsetRoot, { optional: true })
  const direction = injectDirection()
  const scope = labelable.provided ? plain(labelable) : { ...plain(labelable) }
  const options = () => root.options!() as unknown as ListboxFlags & Record<string, unknown>
  const view = derived(root, (instance, tracker) => {
    const seen = instance.view(tracker)
    return listboxValueOf(seen.state as ListboxView, seen.options as ListboxFlags)
  })
  const value = computed(() => view().value)
  const id = computed(() => owner.id() ?? root.id)
  const input = computed(() => ({
    id: id(),
    field,
    form,
    labelable: scope,
    scope: undefined,
    legendId: fieldset?.legendId(),
  }))
  let linked: ListboxFieldLink | undefined
  const link = () => (linked ??= new ListboxFieldLink(instanceOf(root)))
  effect(() => link().write(input()))
  afterRenderEffect(() => {
    const next = input()
    void value()
    link().sync(next)
  })

  const disabled = computed(() => Boolean(fieldContext.disabled()) || Boolean(options().disabled))
  const name = computed(() => fieldContext.name() ?? (options().name as string | undefined))
  const hidden = computed(() =>
    getListboxHiddenInputs({
      value: value(),
      multiple: Boolean(options().multiple),
      name: name(),
      id: id(),
      required: Boolean(options().required),
      itemToStringValue: options().itemToStringValue,
    }),
  )
  const api = () => instanceOf(root).api as unknown as ListboxApi
  injectHiddenInputs({
    host,
    form: () => options().form,
    disabled,
    inputRef: () => options().inputRef as never,
    entries: () => hidden().entries,
    props: () => {
      const { input: shared } = hidden()
      const isDisabled = disabled()
      return {
        ...fieldContext.validation.getValidationProps(isDisabled, {
          // Moves focus to the item that holds the tab stop when the hidden input is focused.
          onFocus: () => api().focusTabStop(),
          // The input only mirrors the value; the controlled `value` is put back.
          onInput: (event: Event) => {
            const target = event.currentTarget as HTMLInputElement
            const next = untracked(hidden).input.value
            if (target.value !== next) target.value = next
          },
        }),
        ...shared,
        form: options().form,
        type: hiddenInputType(
          fieldContext.provided,
          name(),
          undefined,
          Boolean(options().required),
          options().inputRef,
        ),
        disabled: isDisabled,
        readOnly: Boolean(options().readOnly),
        style: getHiddenInputStyle(name()),
        onInvalid: handleHiddenInputInvalid,
        tabIndex: -1,
        'aria-hidden': true,
      }
    },
  })

  const nameCheck = new ListboxNameCheck()
  afterRenderEffect(() => {
    const labelledBy = labelable.labelId() ?? fieldset?.legendId()
    nameCheck.check(
      labelledBy || host.getAttribute('aria-labelledby') || host.getAttribute('aria-label'),
    )
  })
  inject(DestroyRef).onDestroy(() => nameCheck.dispose())

  const optimistic = injectOptimistic(root, owner, 'value')
  const hostActive = derived(
    root,
    (instance, tracker) => (instance.view(tracker).state as ListboxView).hostActive,
  )
  const context = inject(LISTBOX)
  Object.defineProperty(context, 'controller', {
    get: () => api().listbox,
    enumerable: true,
  })
  Object.assign(context, {
    value,
    multiple: computed(() => Boolean(options().multiple)),
    disabled,
    readOnly: computed(() => Boolean(options().readOnly)),
    isItemEqualToValue: computed(
      () => (options().isItemEqualToValue ?? defaultItemEquality) as (a: any, b: any) => boolean,
    ),
    empty: computed(() => Boolean((owner.state() as { empty?: boolean }).empty)),
    items: computed(() => options().items as readonly any[] | undefined),
    virtualized: computed(() => Boolean(options().virtualized) || hostActive().value),
  })

  return {
    root,
    ownField: true,
    options: () => ({
      ...optimistic(),
      isItemEqualToValue: owner.isItemEqualToValue(),
      itemToStringLabel: owner.itemToStringLabel(),
      isItemDisabled: owner.isItemDisabled(),
      itemToStringValue: owner.itemToStringValue(),
      onHighlightChange: (next: unknown) => owner.highlightChange.emit(next),
    }),
    props() {
      const rtl = direction() === 'rtl'
      untracked(() => (api() as unknown as { setRtl(rtl: boolean): void }).setRtl(rtl))
      return {}
    },
  }
}

export interface ListboxItemOwner {
  value(): any
  index(): number | undefined
  state(): { selected: boolean; highlighted: boolean }
}

/** A value the item's parts read: its value and what the list says of it. */
export const provideListboxItemContext: Provider = {
  provide: LISTBOX_ITEM,
  useFactory: () => ({}) as ListboxItemContextValue,
}

export function injectListboxItem(owner: ListboxItemOwner): PartHooks {
  const root = injectRoot(listboxPrimitive)
  const row = injectVirtualizerItem()
  const key = createBaseUiId()
  Object.assign(inject(LISTBOX_ITEM), {
    value: computed(() => owner.value()),
    selected: computed(() => owner.state().selected),
    highlighted: computed(() => owner.state().highlighted),
  } satisfies ListboxItemContextValue)
  return {
    root,
    props: () => ({ key, index: owner.index() ?? row?.().index }),
  }
}

/** The check mark an indicator without content shows. */
export function appendCheckMark(host: HTMLElement) {
  if (host.childNodes.length === 0) {
    host.textContent = '✔️'
  }
}

/** The indicator keeps its element until its exit animation ends, and shows a check mark unless it has content. */
export function injectListboxItemIndicator(owner: Owner): PartHooks {
  const root = injectRoot(listboxPrimitive)
  const item = injectListboxItemContext()
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const key = createBaseUiId()
  const { mounted, transitionStatus } = useTransitionStatus(
    () => item.selected(),
    () => host,
  )
  return {
    root,
    props: () => ({
      key,
      value: item.value(),
      keepMounted: Boolean(owner.keepMounted()) || mounted(),
      transitionStatus: transitionStatus(),
    }),
  }
}

export const provideListboxGroupContext: Provider = {
  provide: LISTBOX_GROUP,
  useFactory: () => {
    const labelId = signal<string | undefined>(undefined)
    return {
      labelId: labelId.asReadonly(),
      setLabelId(update) {
        labelId.update((current) => (typeof update === 'function' ? update(current) : update))
      },
    } satisfies ListboxGroupContextValue
  },
}

export function injectListboxGroup(_owner?: object): PartHooks {
  const root = injectRoot(listboxPrimitive)
  const { labelId } = inject(LISTBOX_GROUP)
  return { root, props: () => ({ labelId: labelId() }) }
}

/** The id of a group's label, which the group's `aria-labelledby` names. */
export function injectListboxGroupLabelId(owner: Owner): Signal<string> {
  const { setLabelId } = injectListboxGroupContext()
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
