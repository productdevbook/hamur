<script lang="ts">
  import {
    hasComboboxValue,
    hasNullItemLabel,
    resolveSelectedLabel,
    resolveSelectedLabels,
  } from '@hamur/ui-core'
  import { comboboxKind } from '@hamur/ui-dom/combobox-primitive'
  import type { ComboboxRuntime } from '@hamur/ui-dom/popups/comboboxRuntime'
  import ValueLabel from '../internals/ValueLabel.svelte'
  import { requireRoot } from '../internals/options.svelte'
  import { useSelect } from '../internals/primitive.svelte'
  import type { ComboboxValueProps } from './types'

  let { placeholder, children }: ComboboxValueProps = $props()
  const instance = requireRoot('combobox')
  // svelte-ignore state_referenced_locally
  const api = instance.api as unknown as ComboboxRuntime
  const value = useSelect(instance, (state, options) => comboboxKind.selected(state, options))
  const items = useSelect(instance, (_, options) => options.items)
  const multiple = useSelect(instance, (_, options) => Boolean(options.multiple))

  const filled = $derived(
    hasComboboxValue(value.value, multiple.value ? 'multiple' : 'single'),
  )
  const showPlaceholder = $derived(
    !filled && placeholder != null && children == null && !hasNullItemLabel(items.value),
  )
  const locale = useSelect(instance, (_, options) => options.locale)
  const labels = $derived.by((): unknown[] => {
    if (children || showPlaceholder) return []
    const current = (locale.value, value.value)
    const { itemToStringLabel } = api.derived()
    return multiple.value && Array.isArray(current)
      ? resolveSelectedLabels(current, items.value, itemToStringLabel)
      : [resolveSelectedLabel(current, items.value, itemToStringLabel)]
  })
</script>

<!-- One line: the whitespace between the labels would be text. -->
{#if children}{@render children(value.value)}{:else if showPlaceholder}<ValueLabel label={placeholder} />{:else}{#each labels as label, index (index)}{#if index > 0}{', '}{/if}<ValueLabel {label} />{/each}{/if}
