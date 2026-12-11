import { Component } from '@angular/core'
import { Button } from '@hamur/ui/angular/button/button'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogOverlay,
  DialogPortal,
  DialogTitle,
  DialogTrigger,
} from '@hamur/ui/angular/dialog/dialog'

@Component({
  selector: 'ui-dialog-demo',
  imports: [
    Button,
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogOverlay,
    DialogPortal,
    DialogTitle,
    DialogTrigger,
  ],
  template: `
    <ng-container uiDialog>
      <button uiDialogTrigger uiButton variant="outline">Open dialog</button>
      <ng-template uiDialogPortal>
        <div uiDialogOverlay></div>
        <div uiDialogContent>
          <div uiDialogHeader>
            <h2 uiDialogTitle>Rename project</h2>
            <p uiDialogDescription>The new name shows everywhere the project is listed.</p>
          </div>
          <div uiDialogFooter>
            <button uiDialogClose uiButton variant="outline">Cancel</button>
            <button uiButton>Save</button>
          </div>
        </div>
      </ng-template>
    </ng-container>
  `,
})
export default class Example {}
