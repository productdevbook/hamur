<script lang="ts">
  import { getSliderValueText, getSliderViewValues } from '@hamur/ui-dom/slider'
  import { resolveFormatLocale } from '../internals/formatLocale'
  import { useIsHydrating } from '../internals/internals.svelte'
  import { useInstance, useSelect } from '../internals/primitive.svelte'
  import type { SliderValueProps } from './types'

  let { children }: Pick<SliderValueProps, 'children'> = $props()
  const uid = $props.id()
  const hydrating = useIsHydrating(uid)
  const instance = useInstance('slider')!
  const values = useSelect(instance, (state, options) => getSliderViewValues(state, options).values)
  const locale = useSelect(instance, (_, options) => options.locale)
  const format = useSelect(instance, (_, options) => options.format)
  const shown = $derived(
    getSliderValueText(values.value, resolveFormatLocale(locale.value, hydrating.value), format.value),
  )
</script>

{#if children}{@render children(shown.formatted, values.value)}{:else}{shown.text}{/if}
