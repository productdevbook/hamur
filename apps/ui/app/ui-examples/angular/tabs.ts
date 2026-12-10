import { Component } from '@angular/core'
import { Button } from '@/components/ui/button/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card/card'
import { Input } from '@/components/ui/input/input'
import { Label } from '@/components/ui/label/label'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs/tabs'

@Component({
  selector: 'ui-tabs-demo',
  imports: [
    Button,
    Card,
    CardContent,
    CardDescription,
    CardFooter,
    CardHeader,
    CardTitle,
    Input,
    Label,
    Tabs,
    TabsContent,
    TabsList,
    TabsTrigger,
  ],
  template: `
    <div uiTabs defaultValue="account" class="w-sm max-w-full">
      <div uiTabsList>
        <button uiTabsTrigger value="account">Account</button>
        <button uiTabsTrigger value="password">Password</button>
      </div>
      <div uiTabsContent value="account">
        <div uiCard>
          <div uiCardHeader>
            <div uiCardTitle>Account</div>
            <div uiCardDescription>
              Make changes to your account here. Click save when you're done.
            </div>
          </div>
          <div uiCardContent class="grid gap-6">
            <div class="grid gap-3">
              <label uiLabel for="tabs-demo-name">Name</label>
              <input uiInput id="tabs-demo-name" value="Pedro Duarte" />
            </div>
            <div class="grid gap-3">
              <label uiLabel for="tabs-demo-username">Username</label>
              <input uiInput id="tabs-demo-username" value="&#64;peduarte" />
            </div>
          </div>
          <div uiCardFooter>
            <button uiButton>Save changes</button>
          </div>
        </div>
      </div>
      <div uiTabsContent value="password">
        <div uiCard>
          <div uiCardHeader>
            <div uiCardTitle>Password</div>
            <div uiCardDescription>
              Change your password here. After saving, you'll be logged out.
            </div>
          </div>
          <div uiCardContent class="grid gap-6">
            <div class="grid gap-3">
              <label uiLabel for="tabs-demo-current">Current password</label>
              <input uiInput id="tabs-demo-current" type="password" />
            </div>
            <div class="grid gap-3">
              <label uiLabel for="tabs-demo-new">New password</label>
              <input uiInput id="tabs-demo-new" type="password" />
            </div>
          </div>
          <div uiCardFooter>
            <button uiButton>Save password</button>
          </div>
        </div>
      </div>
    </div>
  `,
})
export class Example {}
