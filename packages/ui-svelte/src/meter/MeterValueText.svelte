<script lang="ts">
  import { getMeterValueChildren } from '@hamur/ui-core/meter'
  import { resolveFormatLocale } from '../internals/formatLocale'
  import { useIsHydrating } from '../internals/internals.svelte'
  import { useInstance, useSelect } from '../internals/primitive.svelte'
  import type { MeterValueProps } from './types'

  let { children }: Pick<MeterValueProps, 'children'> = $props()
  const uid = $props.id()
  const hydrating = useIsHydrating(uid)
  const instance = useInstance('meter')!
  const text = useSelect(instance, (_, options) =>
    getMeterValueChildren(
      options,
      resolveFormatLocale(options.locale, hydrating.value),
      children ? (formatted: string) => formatted : null,
    ),
  )
  const value = useSelect(instance, (_, options) => options.value)
</script>

{#if children}{@render children(text.value, value.value)}{:else}{text.value}{/if}
