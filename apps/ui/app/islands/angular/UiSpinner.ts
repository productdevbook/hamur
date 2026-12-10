import { Component } from '@angular/core'
import { Spinner } from '@hamur/ui/angular/spinner/spinner'

@Component({
  selector: 'ui-spinner-demo',
  imports: [Spinner],
  template: `
    <div class="flex items-center gap-2 text-sm">
      <svg uiSpinner></svg>
      <span>Saving changes</span>
    </div>
  `,
})
export default class Example {}
