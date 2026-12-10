import { Component } from '@angular/core'
import { ScrollArea } from '@hamur/ui/angular/scroll-area/scroll-area'
import { Separator } from '@hamur/ui/angular/separator/separator'

const tags = Array.from({ length: 50 }).map((_, i, a) => `v1.2.0-beta.${a.length - i}`)

@Component({
  selector: 'ui-scroll-area-demo',
  imports: [ScrollArea, Separator],
  template: `
    <div uiScrollArea class="h-72 w-48 rounded-md border">
      <div class="p-4">
        <h4 class="mb-4 text-sm leading-none font-medium">Tags</h4>
        @for (tag of tags; track tag) {
          <div class="text-sm">{{ tag }}</div>
          <div uiSeparator class="my-2"></div>
        }
      </div>
    </div>
  `,
})
export default class Example {
  readonly tags = tags
}
