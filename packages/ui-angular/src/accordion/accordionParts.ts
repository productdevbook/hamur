import { booleanAttribute, computed, inject } from '@angular/core'
import type { Provider, Signal } from '@angular/core'
import type { AccordionChangeEventDetails } from '@hamur/ui-core'
import {
  accordionItemPrimitive,
  accordionPrimitive,
  getAccordionPanelAnimationOverride,
} from '@hamur/ui-dom/accordion'
import type { AccordionApi, AccordionItemApi, AccordionView } from '@hamur/ui-dom/accordion'
import { createBaseUiId } from '../internals/ids'
import { injectOptimistic } from '../internals/optimistic'
import { derived, injectRoot, instanceOf, tokenOf } from '../internals/primitive'
import type { PartHooks, Root } from '../internals/primitive'
import { ACCORDION_ITEM, ACCORDION_ROOT } from './context'
import type { AccordionItemContextValue, AccordionRootContextValue } from './context'

type Owner = Record<string, any>

export const toOptionalBoolean = (value: unknown) =>
  value === undefined ? undefined : booleanAttribute(value)
export const toBoolean = (value: unknown) => booleanAttribute(value)
export const toId = (value: string | undefined) => value || undefined

/** The contexts are filled by the Root's and the Item's hooks, which the parts below read. */
export const provideAccordionRootContext: Provider = {
  provide: ACCORDION_ROOT,
  useFactory: () => ({}) as AccordionRootContextValue,
}
export const provideAccordionItemContext: Provider = {
  provide: ACCORDION_ITEM,
  useFactory: () => ({}) as AccordionItemContextValue,
}
export const injectAccordionRootValue = () => inject(ACCORDION_ROOT)
export const injectAccordionItemValue = () => inject(ACCORDION_ITEM)

interface RootView {
  state: AccordionView
  options: { disabled: boolean; hiddenUntilFound: boolean; keepMounted?: boolean; orientation: any }
}

export function injectAccordionRoot(owner: Owner): PartHooks {
  const root = injectRoot(accordionPrimitive)
  const seen = derived(root, (instance, tracker) => instance.view(tracker) as unknown as RootView)
  const view = computed(() => seen().value)
  const api = () => instanceOf(root).api as unknown as AccordionApi
  Object.assign(inject(ACCORDION_ROOT), {
    disabled: computed(() => view().options.disabled),
    hiddenUntilFound: computed(() => view().options.hiddenUntilFound),
    keepMounted: computed(() => view().options.keepMounted ?? false),
    state: computed(() => ({
      value: view().state.value,
      disabled: view().options.disabled,
      orientation: view().options.orientation,
    })),
    value: computed(() => view().state.value),
    handleValueChange: (
      itemValue: unknown,
      nextOpen: boolean,
      details: AccordionChangeEventDetails,
    ) => void api().setItemOpen(itemValue, nextOpen, details, undefined),
  } satisfies Partial<AccordionRootContextValue>)
  return { root, options: injectOptimistic(root, owner, 'value') }
}

export function injectAccordionCurrentValue(): Signal<any> {
  return inject(ACCORDION_ROOT).value
}

/** The item's instance, with upstream's error for a part outside an Item. */
function injectItemRoot(): Root {
  const root = inject(tokenOf(accordionItemPrimitive), { optional: true })
  if (!root) {
    throw new Error(
      'Base UI: AccordionItemContext is missing. Accordion parts must be placed within <Accordion.Item>.',
    )
  }
  return root
}

const fallbacks = new WeakMap<object, string>()

export function injectAccordionItem(owner: Owner): PartHooks {
  const root = injectRoot(accordionItemPrimitive)
  const accordion = injectRoot(accordionPrimitive)
  const fallback = createBaseUiId()
  fallbacks.set(owner, fallback)
  const triggerId = derived(
    root,
    (instance, tracker) =>
      instance.part('panel' as never, {}).evaluate({}, tracker).attrs['aria-labelledby'],
  )
  const defaultTriggerId = `${root.id}-trigger`
  Object.assign(inject(ACCORDION_ITEM), {
    defaultTriggerId,
    open: computed(() => Boolean(owner.state().open)),
    state: computed(() => owner.state()),
    setTriggerId: injectRegistrar('trigger'),
    triggerId: computed(() => (triggerId().value as string | undefined) ?? defaultTriggerId),
  } satisfies Partial<AccordionItemContextValue>)
  return {
    root,
    options: () => ({
      value: owner.value() ?? fallback,
      root: instanceOf(accordion),
      onOpenChange: (open: boolean, details: unknown) => owner.openChange.emit({ open, details }),
    }),
  }
}

export function injectAccordionItemPart(_owner?: object): PartHooks {
  return { root: injectItemRoot() }
}

export function injectAccordionPanel(_owner?: object): PartHooks {
  const root = injectItemRoot()
  return { root, style: () => getAccordionPanelAnimationOverride(instanceOf(root)) }
}

const itemApi = (root: Root) => instanceOf(root).api as unknown as AccordionItemApi

export const injectItemValue = (owner: Owner) =>
  computed(() => owner.value() ?? fallbacks.get(owner))
export const injectItemOpenChange = (owner: Owner) => (open: boolean, details: unknown) =>
  owner.openChange.emit({ open, details })

export const callItemApi = (name: 'toggle' | 'setMounted' | 'setOpen') => {
  const root = injectRoot(accordionItemPrimitive)
  return (...args: any[]) => (itemApi(root) as any)[name](...args)
}

export const injectItemMounted = (owner: Owner) => computed(() => !owner.state().hidden)

export function injectItemTransitionStatus() {
  const root = injectRoot(accordionItemPrimitive)
  const seen = derived(
    root,
    (instance, tracker) =>
      (
        instance.part('panel' as never, {}).evaluate({}, tracker).state as {
          transitionStatus?: string
        }
      ).transitionStatus,
  )
  return computed(() => seen().value)
}

export const injectDefaultPanelId = () => `${injectRoot(accordionItemPrimitive).id}-panel`

export function injectPanelId(owner: Owner) {
  const controls = derived(
    injectRoot(accordionItemPrimitive),
    (instance, tracker) =>
      instance.part('trigger' as never, {}).evaluate({}, tracker).attrs['aria-controls'],
  )
  return computed(() => (controls().value as string | undefined) ?? owner.defaultPanelId)
}

export const injectItemTriggerId = () => inject(ACCORDION_ITEM).triggerId

/** Registers the id of a trigger or a panel the author wrote; `null` means it unmounted. */
function injectRegistrar(slot: 'trigger' | 'panel') {
  const root = injectRoot(accordionItemPrimitive)
  let current: string | null | undefined
  let off: (() => void) | undefined
  return (update: (current: string | null | undefined) => string | null | undefined) => {
    off?.()
    current = update(current)
    off = current
      ? instanceOf(root)
          .part(slot as never, {})
          .register(current)
      : undefined
  }
}

export const injectSetPanelIdState = () => injectRegistrar('panel')

export const injectItemState = (owner: Owner) => owner.state
