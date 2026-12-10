<script lang="ts">
  import { getProgressValueChildren } from '@hamur/ui-core/progress'
  import { resolveFormatLocale } from '../internals/formatLocale'
  import { useIsHydrating } from '../internals/internals.svelte'
  import { useInstance, useSelect } from '../internals/primitive.svelte'
  import type { ProgressValueProps } from './types'

  let { children }: Pick<ProgressValueProps, 'children'> = $props()
  const uid = $props.id()
  const hydrating = useIsHydrating(uid)
  const instance = useInstance('progress')!
  const text = useSelect(instance, (_, options) =>
    getProgressValueChildren(
      options,
      resolveFormatLocale(options.locale, hydrating.value),
      children ? (formatted: string) => formatted : null,
    ),
  )
  const value = useSelect(instance, (_, options) => options.value)
</script>

{#if children}{@render children(text.value, value.value)}{:else}{text.value}{/if}
