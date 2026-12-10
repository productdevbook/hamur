import { InjectionToken, inject } from '@angular/core'
import type { Signal } from '@angular/core'
import type { ListboxController } from '@hamur/ui-dom/listbox'

/** What the list shares with its items: its engine, value and options. */
export interface ListboxContextValue {
  readonly controller: ListboxController
  value: Signal<any>
  multiple: Signal<boolean>
  disabled: Signal<boolean>
  readOnly: Signal<boolean>
  isItemEqualToValue: Signal<(itemValue: any, value: any) => boolean>
  empty: Signal<boolean>
  items: Signal<readonly any[] | undefined>
  virtualized: Signal<boolean>
}

/** What an item shares with its indicator. */
export interface ListboxItemContextValue {
  value: Signal<any>
  selected: Signal<boolean>
  highlighted: Signal<boolean>
}

export interface ListboxGroupContextValue {
  labelId: Signal<string | undefined>
  setLabelId(
    update: string | undefined | ((current: string | undefined) => string | undefined),
  ): void
}

export const LISTBOX = new InjectionToken<ListboxContextValue>('BaseUiListbox')
export const LISTBOX_ITEM = new InjectionToken<ListboxItemContextValue>('BaseUiListboxItem')
export const LISTBOX_GROUP = new InjectionToken<ListboxGroupContextValue>('BaseUiListboxGroup')

export function injectListboxItemContext() {
  const context = inject(LISTBOX_ITEM, { optional: true })
  if (context === null) {
    throw new Error(
      'Base UI: ListboxItemContext is missing. ListboxItem parts must be placed within <Listbox.Item>.',
    )
  }
  return context
}

export function injectListboxGroupContext() {
  const context = inject(LISTBOX_GROUP, { optional: true })
  if (context === null) {
    throw new Error(
      'Base UI: ListboxGroupContext is missing. ListboxGroup parts must be placed within <Listbox.Group>.',
    )
  }
  return context
}
