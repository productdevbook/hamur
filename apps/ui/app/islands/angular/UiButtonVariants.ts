import { Component } from '@angular/core'
import { Button } from '@hamur/ui/angular/button/button'

@Component({
  selector: 'ui-button-variants',
  imports: [Button],
  template: `
    <div class="flex flex-wrap items-center gap-2">
      <button uiButton>Default</button>
      <button uiButton variant="secondary">Secondary</button>
      <button uiButton variant="outline">Outline</button>
      <button uiButton variant="ghost">Ghost</button>
      <button uiButton variant="destructive">Destructive</button>
      <button uiButton variant="link">Link</button>
    </div>
  `,
})
export default class Example {}
