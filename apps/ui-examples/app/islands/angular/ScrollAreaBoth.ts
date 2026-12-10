import { Component } from '@angular/core'
import { ScrollArea } from '@hamur/ui-angular/scroll-area'

@Component({
  selector: 'scroll-area-both-example',
  imports: [ScrollArea],
  template: `
    <div hamurScrollAreaRoot class="scroll-area">
      <div hamurScrollAreaViewport class="scroll-viewport">
        <div hamurScrollAreaContent>
          <ul class="scroll-grid">
            @for (cell of cells; track cell) {
              <li>{{ cell }}</li>
            }
          </ul>
        </div>
      </div>
      <div hamurScrollAreaScrollbar class="scrollbar">
        <div hamurScrollAreaThumb class="scroll-thumb"></div>
      </div>
      <div hamurScrollAreaScrollbar class="scrollbar" orientation="horizontal">
        <div hamurScrollAreaThumb class="scroll-thumb"></div>
      </div>
      <div hamurScrollAreaCorner></div>
    </div>
  `,
})
export default class Example {
  cells = Array.from({ length: 100 }, (_, i) => i + 1)
}
