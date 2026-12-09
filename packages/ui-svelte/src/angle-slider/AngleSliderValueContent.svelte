<script lang="ts">
  import type { Snippet } from 'svelte'
  import { formatAngleSliderValue } from '@hamur/ui-core'
  import { getAngleSliderValue } from '@hamur/ui-dom/angle-slider'
  import { resolveFormatLocale } from '../internals/formatLocale'
  import { useIsHydrating } from '../internals/internals.svelte'
  import { useInstance, useSelect } from '../internals/primitive.svelte'

  let {
    children,
  }: { children?: Snippet<[formattedValue: string, value: number]> | null | undefined } = $props()
  const uid = $props.id()
  const hydrating = useIsHydrating(uid)
  const instance = useInstance('angle-slider')!
  const value = useSelect(instance, getAngleSliderValue)
  const locale = useSelect(instance, (_, options) => options.locale)
  const format = useSelect(instance, (_, options) => options.format)
  const text = $derived(
    formatAngleSliderValue(
      value.value,
      resolveFormatLocale(locale.value, hydrating.value),
      format.value,
    ),
  )
</script>

{#if children}{@render children(text, value.value)}{:else}{text}{/if}
