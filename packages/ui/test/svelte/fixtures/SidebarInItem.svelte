<script lang="ts">
  import type { Snippet } from 'svelte'
  import { SidebarMenuItem, SidebarProvider } from '../../../svelte/sidebar'

  let { children }: { children?: Snippet } = $props()
</script>

<SidebarProvider>
  <SidebarMenuItem>{@render children?.()}</SidebarMenuItem>
</SidebarProvider>
