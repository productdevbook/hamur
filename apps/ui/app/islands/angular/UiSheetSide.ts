import { Component } from '@angular/core'
import { DialogPortal } from '@hamur/ui-angular/dialog'
import { Button } from '@hamur/ui/angular/button/button'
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
  selector: 'ui-sheet-side',
  imports: [
    Button,
    DialogPortal,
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
    <div class="flex flex-wrap gap-2">
      @for (side of sides; track side) {
        <ng-container uiSheet>
          <button uiSheetTrigger uiButton variant="outline" class="capitalize">{{ side }}</button>
          <ng-template hamurDialogPortal>
            <div uiSheetContent [side]="side">
              <div uiSheetHeader>
                <h2 uiSheetTitle>Edit profile</h2>
                <p uiSheetDescription>
                  Make changes to your profile here. Click save when you're done.
                </p>
              </div>
              <div uiSheetFooter>
                <button uiButton type="submit">Save changes</button>
                <button uiSheetClose uiButton variant="outline">Cancel</button>
              </div>
            </div>
          </ng-template>
        </ng-container>
      }
    </div>
  `,
})
export default class Example {
  readonly sides = ['top', 'right', 'bottom', 'left'] as const
}
