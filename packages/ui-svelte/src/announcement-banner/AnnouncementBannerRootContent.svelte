<script lang="ts">
  import type { Snippet } from 'svelte'
  import { getAnnouncementBannerPrehydrationScript } from '@hamur/ui-dom/announcement-banner-prehydration'
  import { useCSPContext } from '../internals/csp.svelte'
  import { useIsHydrating } from '../internals/internals.svelte'
  import { useInstance, useSelect } from '../internals/primitive.svelte'

  let { children }: { children?: Snippet | undefined } = $props()
  const instance = useInstance('announcement-banner')!
  const csp = useCSPContext()
  const uid = $props.id()
  const hydrating = useIsHydrating(uid)
  const script = useSelect(instance, (_state, options) =>
    getAnnouncementBannerPrehydrationScript(options as never),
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
