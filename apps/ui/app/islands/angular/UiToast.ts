import { Component } from '@angular/core'
import { Button } from '@hamur/ui/angular/button/button'
import { Toaster, toast } from '@hamur/ui/angular/toast/toast'

@Component({
  selector: 'ui-toast-demo',
  imports: [Button, Toaster],
  template: `
    <button uiButton variant="outline" (click)="show()">Show Toast</button>
    <div uiToaster></div>
  `,
})
export default class Example {
  show() {
    toast.add({
      title: 'Event has been created',
      description: 'Sunday, December 03, 2023 at 9:00 AM',
      actionProps: { children: 'Undo', onClick: () => console.info('Undo') },
    })
  }
}
