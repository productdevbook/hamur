<script lang="ts">
  import type { Snippet } from 'svelte'
  import { getSidebarPrehydrationScript } from '@hamur/ui-dom/sidebar-prehydration'
  import { useCSPContext } from '../internals/csp.svelte'
  import { useIsHydrating } from '../internals/internals.svelte'
  import { useInstance, useSelect } from '../internals/primitive.svelte'

  let { children }: { children?: Snippet | undefined } = $props()
  const instance = useInstance('sidebar')!
  const csp = useCSPContext()
  const uid = $props.id()
  const hydrating = useIsHydrating(uid)
  const script = useSelect(instance, (_state, options) =>
    getSidebarPrehydrationScript(options as never),
  )
  // The closing tag is split: a literal one would end this script block.
  const markup = $derived(
    script.value && hydrating.value
      ? `<script${csp.nonce ? ` nonce="${csp.nonce}"` : ''}>${script.value}</` + 'script>'
      : undefined,
  )
</script>

{@render children?.()}
{#if markup}
  {@html markup}
{/if}
