import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  SidebarNav,
  SidebarProvider,
  SidebarRail,
  SidebarTrigger,
} from '@hamur/ui/solid/sidebar'
import { TooltipProvider } from '@hamur/ui/solid/tooltip'
import type { JSX } from '@solidjs/web'
import { For, Show } from 'solid-js'

function Icon(props: { children: JSX.Element }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      {props.children}
    </svg>
  )
}

const items = [
  {
    title: 'Home',
    url: '#',
    icon: () => (
      <Icon>
        <path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8" />
        <path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
      </Icon>
    ),
  },
  {
    title: 'Inbox',
    url: '#',
    icon: () => (
      <Icon>
        <polyline points="22 12 16 12 14 15 10 15 8 12 2 12" />
        <path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z" />
      </Icon>
    ),
  },
  {
    title: 'Calendar',
    url: '#',
    icon: () => (
      <Icon>
        <path d="M8 2v4" />
        <path d="M16 2v4" />
        <rect width="18" height="18" x="3" y="4" rx="2" />
        <path d="M3 10h18" />
      </Icon>
    ),
  },
  {
    title: 'Search',
    url: '#',
    icon: () => (
      <Icon>
        <circle cx="11" cy="11" r="8" />
        <path d="m21 21-4.3-4.3" />
      </Icon>
    ),
  },
  {
    title: 'Settings',
    url: '#',
    icon: () => (
      <Icon>
        <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" />
        <circle cx="12" cy="12" r="3" />
      </Icon>
    ),
  },
]

// The sidebar is fixed to the viewport in an app. Here it sits in an inset frame, as shadcn's
// docs show it in a block: `absolute h-full` keeps it inside the provider's box.
export default function SidebarDemo() {
  return (
    <TooltipProvider>
      <SidebarProvider
        collapsible="icon"
        class="relative h-96 min-h-0 w-[40rem] max-w-full overflow-hidden rounded-lg border"
      >
        <Sidebar class="absolute h-full">
          <SidebarContent>
            <SidebarNav aria-label="Example application">
              <SidebarGroup>
                <SidebarGroupLabel>Application</SidebarGroupLabel>
                <SidebarGroupContent>
                  <SidebarMenu>
                    <For each={items}>
                      {(item) => (
                        <SidebarMenuItem>
                          <SidebarMenuButton
                            render={(props) => <a href={item.url} {...props} />}
                            isActive={item.title === 'Home'}
                            tooltip={item.title}
                          >
                            {item.icon()}
                            <span>{item.title}</span>
                          </SidebarMenuButton>
                          <Show when={item.title === 'Settings'}>
                            <SidebarMenuSub>
                              <SidebarMenuSubItem>
                                <SidebarMenuSubButton href="#">
                                  <span>Profile</span>
                                </SidebarMenuSubButton>
                              </SidebarMenuSubItem>
                              <SidebarMenuSubItem>
                                <SidebarMenuSubButton href="#">
                                  <span>Billing</span>
                                </SidebarMenuSubButton>
                              </SidebarMenuSubItem>
                            </SidebarMenuSub>
                          </Show>
                        </SidebarMenuItem>
                      )}
                    </For>
                  </SidebarMenu>
                </SidebarGroupContent>
              </SidebarGroup>
            </SidebarNav>
          </SidebarContent>
          <SidebarRail />
        </Sidebar>
        <div class="relative flex w-full flex-1 flex-col bg-background">
          <header class="flex h-12 items-center px-2">
            <SidebarTrigger />
          </header>
        </div>
      </SidebarProvider>
    </TooltipProvider>
  )
}
