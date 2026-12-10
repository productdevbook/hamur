<script lang="ts">
  import {
    hasNullItemLabel,
    hasSelectedValue,
    resolveSelectedLabel,
    resolveSelectedLabels,
  } from '@hamur/ui-core'
  import { selectValueOf } from '@hamur/ui-dom/select'
  import Part from '../internals/Part.svelte'
  import ValueLabel from '../internals/ValueLabel.svelte'
  import { usePart, useSelect } from '../internals/primitive.svelte'
  import { requireRoot } from '../internals/options.svelte'
  import type { SelectValueProps } from './types'

  let { placeholder, ref = $bindable(null), children, ...rest }: SelectValueProps = $props()
  const instance = requireRoot('select')
  const value = useSelect(instance, selectValueOf)
  const items = useSelect(instance, (_, options) => options.items)
  const itemToStringLabel = useSelect(instance, (_, options) => options.itemToStringLabel)
  const itemToStringValue = useSelect(instance, (_, options) => options.itemToStringValue)
  const multiple = useSelect(instance, (_, options) => Boolean(options.multiple))

  const filled = $derived(
    hasSelectedValue(value.value, multiple.value ? 'multiple' : 'single', itemToStringValue.value),
  )
  const showPlaceholder = $derived(
    !filled && placeholder != null && children == null && !hasNullItemLabel(items.value),
  )
  const labels = $derived.by((): unknown[] => {
    if (children || showPlaceholder) return []
    const current = value.value
    return Array.isArray(current)
      ? resolveSelectedLabels(current, items.value, itemToStringLabel.value)
      : [resolveSelectedLabel(current, items.value, itemToStringLabel.value)]
  })

  const part = usePart('select', 'value', () => ({}), () => ({ ...rest, children: content }), {
    ref: (node) => (ref = node as typeof ref),
  })
</script>

<!-- One line: the whitespace between the labels would be text. -->
{#snippet content()}{#if children}{@render children(value.value)}{:else if showPlaceholder}<ValueLabel label={placeholder} />{:else}{#each labels as label, index (index)}{#if index > 0}{', '}{/if}<ValueLabel {label} />{/each}{/if}{/snippet}<!--
--><Part {part} tag="span" />
