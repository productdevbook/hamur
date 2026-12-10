import { Component } from '@angular/core'
import { DialogPortal } from '@hamur/ui-angular/dialog'
import { Button } from '@hamur/ui/angular/button/button'
import { Input } from '@hamur/ui/angular/input/input'
import { Label } from '@hamur/ui/angular/label/label'
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@hamur/ui/angular/sheet/sheet'

@Component({
  selector: 'ui-sheet-demo',
  imports: [
    Button,
    DialogPortal,
    Input,
    Label,
    Sheet,
    SheetClose,
    SheetContent,
    SheetDescription,
    SheetFooter,
    SheetHeader,
    SheetTitle,
    SheetTrigger,
  ],
  template: `
    <ng-container uiSheet>
      <button uiSheetTrigger uiButton variant="outline">Open</button>
      <ng-template hamurDialogPortal>
        <div uiSheetContent>
          <div uiSheetHeader>
            <h2 uiSheetTitle>Edit profile</h2>
            <p uiSheetDescription>
              Make changes to your profile here. Click save when you're done.
            </p>
          </div>
          <div class="grid flex-1 auto-rows-min gap-6 px-4">
            <div class="grid gap-3">
              <label uiLabel for="sheet-demo-name">Name</label>
              <input uiInput id="sheet-demo-name" value="Pedro Duarte" />
            </div>
            <div class="grid gap-3">
              <label uiLabel for="sheet-demo-username">Username</label>
              <input uiInput id="sheet-demo-username" value="&#64;peduarte" />
            </div>
          </div>
          <div uiSheetFooter>
            <button uiButton type="submit">Save changes</button>
            <button uiSheetClose uiButton variant="outline">Close</button>
          </div>
        </div>
      </ng-template>
    </ng-container>
  `,
})
export default class Example {}
