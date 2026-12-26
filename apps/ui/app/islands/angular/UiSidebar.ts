import { Component } from '@angular/core'
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarInset,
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
} from '@hamur/ui/angular/sidebar/sidebar'
import { TooltipProvider } from '@hamur/ui/angular/tooltip/tooltip'

const items = [
  { title: 'Home', url: '#', icon: 'home' },
  { title: 'Inbox', url: '#', icon: 'inbox' },
  { title: 'Calendar', url: '#', icon: 'calendar' },
  { title: 'Search', url: '#', icon: 'search' },
  { title: 'Settings', url: '#', icon: 'settings' },
]

// The sidebar is fixed to the viewport in an app. Here it sits in an inset frame, as shadcn's
// docs show it in a block: `absolute h-full` keeps it inside the provider's box.
@Component({
  selector: 'ui-sidebar-demo',
  imports: [
    Sidebar,
    SidebarContent,
    SidebarGroup,
    SidebarGroupContent,
    SidebarGroupLabel,
    SidebarInset,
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
    TooltipProvider,
  ],
  template: `
    <ng-container uiTooltipProvider>
      <div
        uiSidebarProvider
        class="relative h-96 min-h-0 w-[40rem] max-w-full overflow-hidden rounded-lg border"
      >
        <div uiSidebar class="absolute h-full">
          <div uiSidebarContent>
            <nav uiSidebarNav aria-label="Example application">
              <div uiSidebarGroup>
                <div uiSidebarGroupLabel>Application</div>
                <div uiSidebarGroupContent>
                  <ul uiSidebarMenu>
                    @for (item of items; track item.title) {
                      <li uiSidebarMenuItem>
                        <a
                          uiSidebarMenuButton
                          [href]="item.url"
                          [isActive]="item.title === 'Home'"
                          [tooltip]="item.title"
                        >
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
                            @switch (item.icon) {
                              @case ('home') {
                                <svg:path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8" />
                                <svg:path
                                  d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"
                                />
                              }
                              @case ('inbox') {
                                <svg:polyline points="22 12 16 12 14 15 10 15 8 12 2 12" />
                                <svg:path
                                  d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"
                                />
                              }
                              @case ('calendar') {
                                <svg:path d="M8 2v4" />
                                <svg:path d="M16 2v4" />
                                <svg:rect width="18" height="18" x="3" y="4" rx="2" />
                                <svg:path d="M3 10h18" />
                              }
                              @case ('search') {
                                <svg:circle cx="11" cy="11" r="8" />
                                <svg:path d="m21 21-4.3-4.3" />
                              }
                              @case ('settings') {
                                <svg:path
                                  d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"
                                />
                                <svg:circle cx="12" cy="12" r="3" />
                              }
                            }
                          </svg>
                          <span>{{ item.title }}</span>
                        </a>
                        @if (item.title === 'Settings') {
                          <ul uiSidebarMenuSub>
                            <li uiSidebarMenuSubItem>
                              <a uiSidebarMenuSubButton href="#"><span>Profile</span></a>
                            </li>
                            <li uiSidebarMenuSubItem>
                              <a uiSidebarMenuSubButton href="#"><span>Billing</span></a>
                            </li>
                          </ul>
                        }
                      </li>
                    }
                  </ul>
                </div>
              </div>
            </nav>
          </div>
          <button uiSidebarRail></button>
        </div>
        <div uiSidebarInset>
          <header class="flex h-12 items-center px-2">
            <button uiSidebarTrigger></button>
          </header>
        </div>
      </div>
    </ng-container>
  `,
})
export default class Example {
  protected readonly items = items
}
