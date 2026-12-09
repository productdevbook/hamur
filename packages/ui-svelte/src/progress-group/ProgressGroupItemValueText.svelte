<script lang="ts">
  import { getProgressGroupItemValueChildren } from '@hamur/ui-dom/progress-group'
  import { resolveFormatLocale } from '../internals/formatLocale'
  import { useIsHydrating } from '../internals/internals.svelte'
  import { useInstance, useSelect } from '../internals/primitive.svelte'
  import type { ProgressGroupItemValueProps } from './types'

  let { children }: Pick<ProgressGroupItemValueProps, 'children'> = $props()
  const uid = $props.id()
  const hydrating = useIsHydrating(uid)
  const instance = useInstance('progress-group-item')!
  // The group's options are read through the view, so the text follows what it formats.
  const watched = (state: any, options: any) => {
    const group = state.root?.options
    if (group) void [group.value, group.max, group.format, options.index]
    return group?.locale
  }
  const text = useSelect(instance, (state, options) =>
    getProgressGroupItemValueChildren(
      instance,
      resolveFormatLocale(watched(state, options), hydrating.value),
      children ? (formatted: string) => formatted : null,
    ),
  )
  const value = useSelect(instance, (state, options) => {
    watched(state, options)
    return getProgressGroupItemValueChildren(instance, undefined, (_formatted: string, entry: number) => entry)
  })
</script>

{#if children}{@render children(text.value as never, value.value as never)}{:else}{text.value}{/if}
