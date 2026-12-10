<script lang="ts">
  import { getMeterGroupValueChildren } from '@hamur/ui-dom/meter-group'
  import { resolveFormatLocale } from '../internals/formatLocale'
  import { useIsHydrating } from '../internals/internals.svelte'
  import { useInstance, useSelect } from '../internals/primitive.svelte'
  import type { MeterGroupValueProps } from './types'

  let { children }: Pick<MeterGroupValueProps, 'children'> = $props()
  const uid = $props.id()
  const hydrating = useIsHydrating(uid)
  const instance = useInstance('meter-group')!
  const text = useSelect(instance, (_, options) =>
    getMeterGroupValueChildren(
      options,
      resolveFormatLocale(options.locale, hydrating.value),
      children ? (formatted: string) => formatted : null,
    ),
  )
  const value = useSelect(instance, (_, options) =>
    getMeterGroupValueChildren(options, undefined, (_formatted: string, total: number) => total),
  )
</script>

{#if children}{@render children(text.value as never, value.value as never)}{:else}{text.value}{/if}
