import {
  DestroyRef,
  ElementRef,
  InjectionToken,
  Renderer2,
  afterEveryRender,
  afterRenderEffect,
  computed,
  effect,
  inject,
  untracked,
} from '@angular/core'
import type { Provider, Signal } from '@angular/core'
import { getHiddenInputStyle, handleHiddenInputInvalid } from '@hamur/ui-core'
import { getListboxHiddenInputs } from '@hamur/ui-dom/listbox'
import {
  SortableListFieldLink,
  getSortableListInstructions,
  sortableListPrimitive,
} from '@hamur/ui-dom/sortable-list'
import type { SortableListApi, SortableListView } from '@hamur/ui-dom/sortable-list'
import { applyProps, createAppliedProps, removeListeners } from '../internals/applyProps'
import { injectDirection } from '../internals/direction'
import { injectFieldContext } from '../internals/fieldContext'
import { injectFormContext } from '../internals/formContext'
import { hiddenInputType } from '../internals/hiddenInputs'
import { newKey } from '../internals/ids'
import { injectModel } from '../internals/instanceModel'
import { injectLabelable } from '../internals/labelable'
import { injectOptimistic } from '../internals/optimistic'
import { generatedId, injectRoot, instanceOf } from '../internals/primitive'
import type { PartHooks } from '../internals/primitive'
import { plain } from '../internals/primitiveForm'
import { lazy } from '../internals/refs'
import { injectSlotElement } from '../internals/slotElement'
import { injectSsrState, markAdded } from '../internals/ssr'
import { FieldsetRoot } from '../fieldset/parts'
import { provideMutedField } from '../date-picker/context'

interface Owner {
  [member: string]: any
}

const EMPTY: readonly unknown[] = Object.freeze([])

/** What an Item shares with the Handle and the MoveButtons inside it. */
export interface SortableListItemContext {
  value: Signal<unknown>
  /** The Item's own `disabled`. */
  itemDisabled: Signal<boolean>
}

export const SORTABLE_LIST_ITEM = new InjectionToken<SortableListItemContext>(
  'BaseUiSortableListItem',
)

const children = new WeakMap<HTMLElement, () => void>()

/**
 * The Root is its Field's control (`SortableListFieldLink`). The instructions, the status region,
 * one hidden input per entry and the validation input are its last children, in that order, and
 * the controller runs after every render.
 */
export function injectSortableListRoot(owner: Owner): PartHooks {
  const root = injectRoot(sortableListPrimitive)
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const renderer = inject(Renderer2)
  const server = injectSsrState().server
  const direction = injectDirection()
  const optimistic = injectOptimistic(root, owner, 'value')
  const fieldContext = injectFieldContext()
  const own = plain(fieldContext)
  const field = new Proxy(own, { get: (_, key) => own[key === 'name' ? 'nameProp' : key] })
  const form = injectFormContext()
  const labelable = injectLabelable()
  const scope = labelable.provided ? plain(labelable) : { ...plain(labelable) }
  const model = injectModel(root, (state, options) => ({
    value: (state as SortableListView).value,
    instructions: getSortableListInstructions(options),
    name: options.name as string | undefined,
    form: options.form as string | undefined,
    disabled: Boolean((state as SortableListView).field.disabled || options.disabled),
    readOnly: Boolean(options.readOnly),
    itemToStringValue: options.itemToStringValue as ((item: unknown) => string) | undefined,
  }))
  const id = computed(() => (owner.id() as string | undefined) ?? root.id)
  const input = computed(() => ({ id: id(), field, form, labelable: scope, scope: undefined }))
  const link = lazy(() => new SortableListFieldLink(instanceOf(root)))
  effect(() => {
    link().write(input())
    untracked(() => root.revision.update((count) => count + 1))
  })
  const api = () => instanceOf(root).api as unknown as SortableListApi
  afterRenderEffect(() => {
    const next = input()
    void model()
    void root.options!()
    link().sync(next)
  })
  const instructions = injectSlotElement(root, 'instructions', 'span')
  const instructionsId = generatedId(root, 'instructions', undefined)
  const status = injectSlotElement(root, 'status', 'div')
  const shared = markAdded(renderer.createElement('input') as HTMLInputElement)
  const entries: HTMLInputElement[] = []
  const sharedApplied = createAppliedProps()
  const hidden = computed(() => {
    const { value, name, itemToStringValue } = model().value
    return getListboxHiddenInputs({
      value: (value ?? EMPTY) as readonly unknown[],
      multiple: true,
      name: fieldContext.name() ?? name,
      id: id(),
      required: false,
      itemToStringValue: itemToStringValue ?? String,
    })
  })

  const layout = () => {
    const nodes: Node[] = [
      ...(instructions.present() ? [instructions.element] : []),
      status.element,
      ...entries,
      shared,
    ]
    for (let index = nodes.length - 1; index >= 0; index -= 1) {
      const node = nodes[index]!
      const next = nodes[index + 1] ?? null
      if (node.parentNode !== host) {
        host.insertBefore(node, next)
      } else if (next && node.nextSibling !== next) {
        host.insertBefore(node, next)
      }
    }
  }
  let placed = false
  children.set(host, () => {
    placed = true
    layout()
  })

  effect(() => {
    const { instructions: text } = model().value
    const present = instructions.present()
    untracked(() => {
      instructions.element.textContent = text ?? ''
      if (present) instructions.element.setAttribute('id', instructionsId)
      if (placed) layout()
    })
  })
  effect((onCleanup) => {
    if (!instructions.present()) return
    onCleanup(
      untracked(() =>
        instanceOf(root)
          .part('instructions' as never, {})
          .register(instructionsId),
      ),
    )
  })

  effect(() => {
    const { input: sharedInput } = hidden()
    const { disabled, readOnly, form: formId, name } = model().value
    const props = {
      ...fieldContext.validation.getValidationProps(disabled, {
        onFocus: () => api().focusFirstHandle(),
        onInput: (event: Event) => {
          const target = event.currentTarget as HTMLInputElement
          if (target.value !== sharedInput.value) target.value = sharedInput.value
        },
      }),
      ...sharedInput,
      form: formId,
      type: hiddenInputType(fieldContext.provided, name, undefined, false, undefined),
      disabled,
      readOnly,
      style: getHiddenInputStyle(name),
      onInvalid: handleHiddenInputInvalid,
      tabIndex: -1,
      'aria-hidden': true,
    }
    untracked(() => {
      applyProps(shared, props, sharedApplied)
      // React renders a controlled input's empty value as an attribute.
      if (props.value === '' && !shared.hasAttribute('value')) shared.setAttribute('value', '')
    })
  })
  fieldContext.validation.inputRef.current = shared

  effect(() => {
    const { entries: wanted } = hidden()
    const { form: formId, disabled } = model().value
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
        element.disabled = disabled
        if (formId) element.setAttribute('form', formId)
        else element.removeAttribute('form')
      })
      if (placed) layout()
    })
  })

  if (!server) afterEveryRender(() => api().afterRender())
  inject(DestroyRef).onDestroy(() => {
    removeListeners(shared, sharedApplied)
    if (fieldContext.validation.inputRef.current === shared) {
      fieldContext.validation.inputRef.current = null
    }
    shared.remove()
    for (const element of entries) element.remove()
  })

  return {
    root,
    ownField: true,
    options: () => ({
      ...optimistic(),
      direction: direction(),
      isItemEqualToValue: owner.isItemEqualToValue(),
      itemToStringLabel: owner.itemToStringLabel(),
      itemToStringValue: owner.itemToStringValue(),
      canMove: owner.canMove(),
    }),
  }
}

export const appendSortableListChildren = (host: HTMLElement) => children.get(host)?.()

/** The Root's value in order, which the List's template renders an Item for each of. */
export function injectSortableListItems() {
  const model = injectModel(
    injectRoot(sortableListPrimitive),
    (state) => (state as SortableListView).value,
  )
  return computed(() => (model().value ?? EMPTY) as readonly any[])
}

/** The list's engine, made from the options when first read. */
export function injectSortableListController() {
  const root = injectRoot(sortableListPrimitive)
  return () => (instanceOf(root).api as unknown as SortableListApi).controller
}

/** `{ move, cancel }`, the same object `actionsRef` receives. */
export function injectSortableListActions() {
  const root = injectRoot(sortableListPrimitive)
  const api = () => instanceOf(root).api as unknown as SortableListApi
  return {
    move: (item: unknown, to: Parameters<SortableListApi['controller']['move']>[1]) =>
      api().controller.move(item, to),
    cancel: () => api().controller.cancel(),
  }
}

/** The Item: its value and `disabled` for the parts inside it, and a muted Field and Fieldset. */
export const provideSortableListItem: Provider[] = [
  ...provideMutedField(false),
  { provide: FieldsetRoot, useValue: null },
  { provide: SORTABLE_LIST_ITEM, useFactory: () => ({}) as SortableListItemContext },
]

export function injectSortableListItem(owner: Owner): PartHooks {
  const root = injectRoot(sortableListPrimitive)
  const key = newKey()
  Object.assign(inject(SORTABLE_LIST_ITEM), {
    value: computed(() => owner.value()),
    itemDisabled: computed(() => Boolean(owner.disabled())),
  } satisfies SortableListItemContext)
  return { root, props: () => ({ key }) }
}

/** A part placed in an Item (Handle, MoveButton): the Item's value, or none outside one. */
export function injectSortableListItemPart(owner: Owner): PartHooks {
  const root = injectRoot(sortableListPrimitive)
  const item = inject(SORTABLE_LIST_ITEM, { optional: true })
  const key = newKey()
  return {
    root,
    props: (authored = {}) => ({
      key,
      item: item?.value(),
      inItem: item != null,
      itemDisabled: item?.itemDisabled(),
      'aria-label': owner.ariaLabel?.() ?? authored['aria-label'],
      'aria-labelledby': owner.ariaLabelledBy?.() ?? authored['aria-labelledby'],
    }),
  }
}

/** The Handle's `aria-describedby` input joins the instructions the primitive names. */
export function injectSortableListHandle(owner: Owner): PartHooks {
  const hooks = injectSortableListItemPart(owner)
  return {
    ...hooks,
    attrs: (own) => {
      const extra = owner.ariaDescribedBy() as string | undefined
      return extra
        ? { 'aria-describedby': [extra, own['aria-describedby']].filter(Boolean).join(' ') }
        : {}
    },
  }
}
