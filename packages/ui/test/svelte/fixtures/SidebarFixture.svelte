<script lang="ts">
  import type { ComponentProps } from 'svelte'
  import {
    Sidebar,
    SidebarContent,
    SidebarInset,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
    SidebarProvider,
    SidebarRail,
    SidebarTrigger,
  } from '../../../svelte/sidebar'
  import { TooltipProvider } from '../../../svelte/tooltip'
  import SidebarState from './SidebarState.svelte'

  let {
    collapsible,
    ...provider
  }: Omit<ComponentProps<typeof SidebarProvider>, 'children'> & {
    collapsible?: 'offcanvas' | 'icon' | 'none'
  } = $props()
</script>

<TooltipProvider>
  <SidebarProvider {...provider}>
    <Sidebar {collapsible}>
      <SidebarContent>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton tooltip="Home">Home</SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarContent>
      <SidebarRail />
    </Sidebar>
    <SidebarInset>
      <SidebarTrigger />
      <SidebarState />
    </SidebarInset>
  </SidebarProvider>
</TooltipProvider>
