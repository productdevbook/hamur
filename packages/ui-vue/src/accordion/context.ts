import type {
  AccordionChangeEventDetails,
  AccordionItemState,
  AccordionOrientation,
  AccordionRootState,
} from '@hamur/ui-core'
import { accordionItemPrimitive, accordionPrimitive } from '@hamur/ui-dom/accordion'
import type { AccordionApi, AccordionView } from '@hamur/ui-dom/accordion'
import { useBaseUiId } from '../internals'
import { injectInstance, useOption } from '../primitive'

/** What a custom part reads from the `Accordion.Root` it sits in. */
export interface AccordionRootContextValue {
  readonly disabled: boolean
  handleValueChange(itemValue: any, nextOpen: boolean, details: AccordionChangeEventDetails): void
  readonly hiddenUntilFound: boolean
  readonly keepMounted: boolean
  readonly state: AccordionRootState
  readonly value: any[]
}

interface RootOptions {
  disabled?: boolean
  hiddenUntilFound?: boolean
  keepMounted?: boolean
  orientation: AccordionOrientation
}

const selectRoot = (state: AccordionView, options: RootOptions) => ({
  disabled: Boolean(options.disabled),
  hiddenUntilFound: options.hiddenUntilFound ?? false,
  keepMounted: options.keepMounted ?? false,
  orientation: options.orientation,
  value: state.value as any[],
})

/** The nearest `Accordion.Root`'s context; it throws outside one. */
export function useAccordionRootContext(): AccordionRootContextValue {
  const instance = injectInstance(accordionPrimitive)
  if (!instance) {
    throw new Error(
      'Base UI: AccordionRootContext is missing. Accordion parts must be placed within <Accordion.Root>.',
    )
  }
  const api = instance.api as unknown as AccordionApi
  const view = useOption(instance, selectRoot)
  return {
    get disabled() {
      return view.value.disabled
    },
    get hiddenUntilFound() {
      return view.value.hiddenUntilFound
    },
    get keepMounted() {
      return view.value.keepMounted
    },
    get value() {
      return view.value.value
    },
    get state() {
      const { value, disabled, orientation } = view.value
      return { value, disabled, orientation }
    },
    handleValueChange: (itemValue, nextOpen, details) =>
      void api.setItemOpen(itemValue, nextOpen, details, undefined),
  }
}

/** What the header, trigger and panel of an `Accordion.Item` read from it. */
export interface AccordionItemContextValue {
  /** The id the trigger would get: the trigger renders its own, so this one names nothing. */
  readonly defaultTriggerId: string
  readonly open: boolean
  readonly state: AccordionItemState
  /** The trigger registers its own id with the item itself: this registers nothing. */
  setTriggerId(update: (current: string | null | undefined) => string | null | undefined): void
  readonly triggerId: string | undefined
}

interface ItemView {
  root:
    | {
        state: AccordionView
        options: RootOptions
      }
    | undefined
  element: Element | undefined
  mounted: boolean
}

const selectItem = (state: ItemView, options: { value: unknown; disabled?: boolean }) => {
  const value = (state.root?.state.value ?? []) as any[]
  const open = value.includes(options.value)
  return {
    open,
    state: {
      value,
      disabled: Boolean(options.disabled || state.root?.options.disabled),
      orientation: state.root?.options.orientation ?? 'vertical',
      hidden: !open && !state.mounted,
      index: (state.element && state.root?.state.itemIndex.get(state.element)) ?? -1,
      open,
    } as AccordionItemState,
  }
}

/** The nearest `Accordion.Item`'s context; it throws outside one. */
export function useAccordionItemContext(): AccordionItemContextValue {
  const instance = injectInstance(accordionItemPrimitive)
  if (!instance) {
    throw new Error(
      'Base UI: AccordionItemContext is missing. Accordion parts must be placed within <Accordion.Item>.',
    )
  }
  const defaultTriggerId = useBaseUiId().value
  const view = useOption(instance, selectItem)
  return {
    defaultTriggerId,
    get open() {
      return view.value.open
    },
    get state() {
      return view.value.state
    },
    setTriggerId() {},
    triggerId: undefined,
  }
}
