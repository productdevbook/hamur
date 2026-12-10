import { Component } from '@angular/core'
import { Kbd, KbdGroup } from '@/components/ui/kbd/kbd'

@Component({
  selector: 'ui-kbd-demo',
  imports: [Kbd, KbdGroup],
  template: `
    <div class="flex items-center gap-2 text-sm">
      <span>Search</span>
      <span uiKbdGroup>
        <kbd uiKbd>⌘</kbd>
        <kbd uiKbd>K</kbd>
      </span>
    </div>
  `,
})
export class Example {}
