import { Component } from '@angular/core'
import { ScrollArea, ScrollBar } from '@hamur/ui/angular/scroll-area/scroll-area'

const works = [
  { artist: 'Ornella Binni', hue: 'bg-muted' },
  { artist: 'Tom Byrom', hue: 'bg-secondary' },
  { artist: 'Vladimir Malyavko', hue: 'bg-accent' },
  { artist: 'Lena Sokolova', hue: 'bg-muted' },
  { artist: 'Kai Lindqvist', hue: 'bg-secondary' },
]

@Component({
  selector: 'ui-scroll-area-horizontal-scrolling',
  imports: [ScrollArea, ScrollBar],
  template: `
    <div uiScrollArea class="w-96 max-w-full rounded-md border whitespace-nowrap">
      <div class="flex w-max gap-4 p-4">
        @for (work of works; track work.artist) {
          <figure class="shrink-0">
            <div class="h-40 w-32 rounded-md" [class]="work.hue"></div>
            <figcaption class="pt-2 text-xs text-muted-foreground">
              Photo by <span class="font-semibold text-foreground">{{ work.artist }}</span>
            </figcaption>
          </figure>
        }
      </div>
      <div uiScrollBar orientation="horizontal"></div>
    </div>
  `,
})
export default class Example {
  readonly works = works
}
