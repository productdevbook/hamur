import { Component } from '@angular/core'
import { Skeleton } from '@hamur/ui/angular/skeleton/skeleton'

@Component({
  selector: 'ui-skeleton-demo',
  imports: [Skeleton],
  template: `
    <div class="flex items-center gap-3">
      <div uiSkeleton class="size-10 rounded-full"></div>
      <div class="flex flex-col gap-2">
        <div uiSkeleton class="h-4 w-48"></div>
        <div uiSkeleton class="h-4 w-32"></div>
      </div>
    </div>
  `,
})
export default class Example {}
