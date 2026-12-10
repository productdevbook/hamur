import { Component } from '@angular/core'
import { Input } from '@hamur/ui/angular/input/input'

@Component({
  selector: 'ui-input-demo',
  imports: [Input],
  template: `
    <input uiInput class="w-64" type="email" placeholder="you@example.com" aria-label="Email" />
  `,
})
export default class Example {}
