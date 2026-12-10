import { Component } from '@angular/core'
import { ScrollArea } from '@hamur/ui-angular/scroll-area'

@Component({
  selector: 'scroll-area-example',
  imports: [ScrollArea],
  template: `
    <div hamurScrollAreaRoot class="scroll-area">
      <div hamurScrollAreaViewport class="scroll-viewport">
        <div hamurScrollAreaContent class="scroll-content">
          @for (text of paragraphs; track text) {
            <p>{{ text }}</p>
          }
        </div>
      </div>
      <div hamurScrollAreaScrollbar class="scrollbar">
        <div hamurScrollAreaThumb class="scroll-thumb"></div>
      </div>
    </div>
  `,
})
export default class Example {
  paragraphs = [
    'Vernacular architecture is building done outside any academic tradition, and without professional guidance.',
    'It is not a particular movement or style, but a broad category of building types, methods of construction and places, both historical and extant.',
    'It usually serves immediate, local needs, is constrained by the materials of its region and reflects local traditions and practices.',
    'More recently it has been examined by designers and the building industry in an effort to be more energy conscious.',
  ]
}
