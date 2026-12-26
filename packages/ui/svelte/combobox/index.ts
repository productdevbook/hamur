export { default as Combobox } from './combobox.svelte'
export { default as ComboboxChip } from './combobox-chip.svelte'
export { default as ComboboxChips } from './combobox-chips.svelte'
export { default as ComboboxChipsInput } from './combobox-chips-input.svelte'
export { default as ComboboxCollection } from './combobox-collection.svelte'
export { default as ComboboxContent } from './combobox-content.svelte'
export { default as ComboboxEmpty } from './combobox-empty.svelte'
export { default as ComboboxGroup } from './combobox-group.svelte'
export { default as ComboboxInput } from './combobox-input.svelte'
export { default as ComboboxItem } from './combobox-item.svelte'
export { default as ComboboxLabel } from './combobox-label.svelte'
export { default as ComboboxTriggerLabel } from './combobox-trigger-label.svelte'
export { default as ComboboxList } from './combobox-list.svelte'
export { default as ComboboxSeparator } from './combobox-separator.svelte'
export { default as ComboboxTrigger } from './combobox-trigger.svelte'
export { default as ComboboxValue } from './combobox-value.svelte'

/** A ref for `ComboboxContent`'s `anchor` (the chips container): `bind:ref={anchor.current}`. */
export function useComboboxAnchor(): { current: HTMLDivElement | null } {
  return { current: null }
}
export { default as ComboboxStatus } from './combobox-status.svelte'
export { default as ComboboxRow } from './combobox-row.svelte'
