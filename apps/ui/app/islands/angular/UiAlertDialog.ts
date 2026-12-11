import { Component } from '@angular/core'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogOverlay,
  AlertDialogPortal,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@hamur/ui/angular/alert-dialog/alert-dialog'
import { Button } from '@hamur/ui/angular/button/button'

@Component({
  selector: 'ui-alert-dialog-demo',
  imports: [
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogOverlay,
    AlertDialogPortal,
    AlertDialogTitle,
    AlertDialogTrigger,
    Button,
  ],
  template: `
    <ng-container uiAlertDialog>
      <button uiAlertDialogTrigger uiButton variant="outline">Show Dialog</button>
      <ng-template uiAlertDialogPortal>
        <div uiAlertDialogOverlay></div>
        <div uiAlertDialogContent>
          <div uiAlertDialogHeader>
            <h2 uiAlertDialogTitle>Are you absolutely sure?</h2>
            <p uiAlertDialogDescription>
              This action cannot be undone. This will permanently delete your account and remove
              your data from our servers.
            </p>
          </div>
          <div uiAlertDialogFooter>
            <button uiAlertDialogCancel>Cancel</button>
            <button uiAlertDialogAction>Continue</button>
          </div>
        </div>
      </ng-template>
    </ng-container>
  `,
})
export default class Example {}
