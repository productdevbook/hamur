<script lang="ts">
  import { getProgressGroupValueChildren } from '@hamur/ui-dom/progress-group'
  import { resolveFormatLocale } from '../internals/formatLocale'
  import { useIsHydrating } from '../internals/internals.svelte'
  import { useInstance, useSelect } from '../internals/primitive.svelte'
  import type { ProgressGroupValueProps } from './types'

  let { children }: Pick<ProgressGroupValueProps, 'children'> = $props()
  const uid = $props.id()
  const hydrating = useIsHydrating(uid)
  const instance = useInstance('progress-group')!
  const text = useSelect(instance, (_, options) =>
    getProgressGroupValueChildren(
      options,
      resolveFormatLocale(options.locale, hydrating.value),
      children ? (formatted: string) => formatted : null,
    ),
  )
  const value = useSelect(instance, (_, options) =>
    getProgressGroupValueChildren(options, undefined, (_formatted: string, total: number) => total),
  )
</script>

{#if children}{@render children(text.value as never, value.value as never)}{:else}{text.value}{/if}
