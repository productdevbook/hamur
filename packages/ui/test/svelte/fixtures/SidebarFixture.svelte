<script lang="ts">
  import type { ComponentProps } from 'svelte'
  import {
    Sidebar,
    SidebarContent,
    SidebarInset,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
    SidebarNav,
    SidebarProvider,
    SidebarRail,
    SidebarTrigger,
  } from '../../../svelte/sidebar'
  import { TooltipProvider } from '../../../svelte/tooltip'
  import SidebarState from './SidebarState.svelte'

  let {
    variant,
    ...provider
  }: Omit<ComponentProps<typeof SidebarProvider>, 'children'> & {
    variant?: 'sidebar' | 'floating' | 'inset'
  } = $props()
</script>

<TooltipProvider>
  <SidebarProvider {...provider}>
    <Sidebar {variant}>
      <SidebarContent>
        <SidebarNav aria-label="Main">
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton tooltip="Home" isActive>Home</SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarNav>
      </SidebarContent>
      <SidebarRail />
    </Sidebar>
    <SidebarInset>
      <SidebarTrigger />
      <SidebarState />
    </SidebarInset>
  </SidebarProvider>
</TooltipProvider>
