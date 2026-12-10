import { Component } from '@angular/core'
import { Button } from '@hamur/ui/angular/button/button'

@Component({
  selector: 'ui-button-sizes',
  imports: [Button],
  template: `
    <div class="flex flex-wrap items-center gap-2">
      <button uiButton size="xs">Extra small</button>
      <button uiButton size="sm">Small</button>
      <button uiButton>Default</button>
      <button uiButton size="lg">Large</button>
    </div>
  `,
})
export default class Example {}
