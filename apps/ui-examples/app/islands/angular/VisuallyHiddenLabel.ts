import { Component } from '@angular/core'
import { VisuallyHidden } from '@hamur/ui-angular/visually-hidden'

@Component({
  selector: 'visually-hidden-label-example',
  imports: [VisuallyHidden],
  template: `
    <div class="stack vh-frame">
      <label>
        <span hamurVisuallyHidden>Search invoices</span>
        <input class="input" type="search" placeholder="Search invoices" />
      </label>
    </div>
  `,
})
export default class Example {}
