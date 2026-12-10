/**
 * Angular components that use items the way an app's template does, by item, at their app paths:
 * the emitted blank app (test/angular/app.ts) and `shadcn-proof --fw angular` write them with the
 * item and type-check them with `ngc`. `ngc` compiles an item's own files without complaint when
 * a part is a tuple of classes the file does not export; only a consumer's template that matches
 * them makes it emit imports of those classes, and then it fails with NG3004 (Sidebar's
 * `SidebarMenuButton`, with and without `tooltip`, was such a tuple).
 */
export const angularConsumers: Record<string, Record<string, string>> = {
  sidebar: {
    'src/app/sidebar-consumer.ts': `import { Component } from '@angular/core'
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
} from '@/components/ui/sidebar/sidebar'

@Component({
  selector: 'app-sidebar-consumer',
  imports: [SidebarProvider, SidebarMenu, SidebarMenuItem, SidebarMenuButton],
  template: \`
    <div uiSidebarProvider>
      <ul uiSidebarMenu>
        <li uiSidebarMenuItem><a uiSidebarMenuButton href="#" isActive>Home</a></li>
        <li uiSidebarMenuItem><button uiSidebarMenuButton tooltip="Inbox">Inbox</button></li>
      </ul>
    </div>
  \`,
})
export class SidebarConsumer {}
`,
  },
}
