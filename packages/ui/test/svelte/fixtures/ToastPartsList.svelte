<script lang="ts">
  import type { Snippet } from 'svelte'
  import type { ToastObject } from '@hamur/ui-svelte/toast'
  import { useToastManager } from '../../../svelte/toast'

  // An app's own list: `useToastManager` inside the provider, a snippet per toast.
  let { children }: { children: Snippet<[ToastObject<any>]> } = $props()

  const manager = useToastManager()
</script>

{#each manager.toasts as item (item.id)}{@render children(item)}{/each}
