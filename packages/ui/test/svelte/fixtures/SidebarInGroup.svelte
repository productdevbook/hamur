<script lang="ts">
  import type { Snippet } from 'svelte'
  import { SidebarGroup, SidebarProvider } from '../../../svelte/sidebar'

  let { children }: { children?: Snippet } = $props()
</script>

<SidebarProvider>
  <SidebarGroup>{@render children?.()}</SidebarGroup>
</SidebarProvider>
