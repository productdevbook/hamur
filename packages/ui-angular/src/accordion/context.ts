import { InjectionToken, inject } from '@angular/core'
import type { Signal } from '@angular/core'
import type {
  AccordionChangeEventDetails,
  AccordionItemState,
  AccordionRootState,
  AccordionValue,
} from '@hamur/ui-core'

/** What `Accordion.Root` shares with its items and panels (upstream's `AccordionRootContext`). */
export interface AccordionRootContextValue {
  disabled: Signal<boolean>
  handleValueChange(
    itemValue: unknown,
    nextOpen: boolean,
    details: AccordionChangeEventDetails,
  ): void
  hiddenUntilFound: Signal<boolean>
  keepMounted: Signal<boolean>
  state: Signal<AccordionRootState>
  value: Signal<AccordionValue>
}

/** What `Accordion.Item` shares with its header, trigger and panel (upstream's `AccordionItemContext`). */
export interface AccordionItemContextValue {
  defaultTriggerId: string
  open: Signal<boolean>
  state: Signal<AccordionItemState>
  /** `undefined` uses the generated fallback; `null` means the trigger unmounted. */
  setTriggerId(update: (current: string | null | undefined) => string | null | undefined): void
  triggerId: Signal<string | undefined>
}

export const ACCORDION_ROOT = new InjectionToken<AccordionRootContextValue>('BaseUiAccordionRoot')
export const ACCORDION_ITEM = new InjectionToken<AccordionItemContextValue>('BaseUiAccordionItem')

export function injectAccordionRootContext() {
  const context = inject(ACCORDION_ROOT, { optional: true })
  if (context === null) {
    throw new Error(
      'Base UI: AccordionRootContext is missing. Accordion parts must be placed within <Accordion.Root>.',
    )
  }
  return context
}

export function injectAccordionItemContext() {
  const context = inject(ACCORDION_ITEM, { optional: true })
  if (context === null) {
    throw new Error(
      'Base UI: AccordionItemContext is missing. Accordion parts must be placed within <Accordion.Item>.',
    )
  }
  return context
}
