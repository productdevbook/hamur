import { Component } from '@angular/core'
import { Badge } from '@/components/ui/badge/badge'

@Component({
  selector: 'ui-badge-demo',
  imports: [Badge],
  template: `
    <div class="flex flex-wrap items-center gap-2">
      <span uiBadge>Badge</span>
      <span uiBadge variant="secondary">Secondary</span>
      <span uiBadge variant="outline">Outline</span>
      <span uiBadge variant="destructive">Destructive</span>
    </div>
  `,
})
export class Example {}
