import { Component } from '@angular/core'
import { Alert, AlertDescription, AlertTitle } from '@hamur/ui/angular/alert/alert'

@Component({
  selector: 'ui-alert-demo',
  imports: [Alert, AlertDescription, AlertTitle],
  template: `
    <div uiAlert class="max-w-md">
      <div uiAlertTitle>Update available</div>
      <div uiAlertDescription>Restart the app to finish installing version 2.4.</div>
    </div>
  `,
})
export default class Example {}
