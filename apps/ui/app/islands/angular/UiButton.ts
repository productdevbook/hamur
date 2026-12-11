import { Component } from '@angular/core'
import { Button } from '@hamur/ui/angular/button/button'

@Component({
  selector: 'ui-button-demo',
  imports: [Button],
  template: `
    <div class="flex flex-wrap items-center gap-2">
      <button uiButton>Button</button>
      <button uiButton variant="outline">Outline</button>
    </div>
  `,
})
export default class Example {}
