import { shallowRef } from 'vue'
import type { ShallowRef } from 'vue'

export { default as Combobox } from './Combobox.vue'
export { default as ComboboxChip } from './ComboboxChip.vue'
export { default as ComboboxChips } from './ComboboxChips.vue'
export { default as ComboboxChipsInput } from './ComboboxChipsInput.vue'
export { default as ComboboxCollection } from './ComboboxCollection.vue'
export { default as ComboboxContent } from './ComboboxContent.vue'
export { default as ComboboxEmpty } from './ComboboxEmpty.vue'
export { default as ComboboxGroup } from './ComboboxGroup.vue'
export { default as ComboboxInput } from './ComboboxInput.vue'
export { default as ComboboxItem } from './ComboboxItem.vue'
export { default as ComboboxLabel } from './ComboboxLabel.vue'
export { default as ComboboxTriggerLabel } from './ComboboxTriggerLabel.vue'
export { default as ComboboxList } from './ComboboxList.vue'
export { default as ComboboxSeparator } from './ComboboxSeparator.vue'
export { default as ComboboxTrigger } from './ComboboxTrigger.vue'
export { default as ComboboxValue } from './ComboboxValue.vue'

/** What `useComboboxAnchor` holds: the chips element, or the `ComboboxChips` instance (its `$el`). */
type ComboboxAnchor = HTMLElement | { $el: HTMLElement | null } | null

/**
 * A holder for `ComboboxContent`'s `anchor` (the chips), as shadcn's `useRef`. Fill it with a
 * template ref, `<ComboboxChips ref="anchor">`, and pass it on, `<ComboboxContent :anchor="anchor">`:
 * Base UI reads a component instance as its element.
 */
export function useComboboxAnchor(): ShallowRef<ComboboxAnchor> {
  return shallowRef<ComboboxAnchor>(null)
}
export { default as ComboboxStatus } from './ComboboxStatus.vue'
export { default as ComboboxRow } from './ComboboxRow.vue'
