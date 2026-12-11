import { Component } from '@angular/core'
import { ColorSwatch } from '@hamur/ui-angular/color-swatch'

@Component({
  selector: 'color-swatch-example',
  imports: [ColorSwatch],
  template: `
    <ul class="color-swatch-list">
      @for (item of colors; track item.caption) {
        <li>
          <div
            hamurColorSwatchRoot
            class="color-swatch color-swatch-large"
            [color]="item.color ?? undefined"
          ></div>
          <span class="muted">{{ item.caption }}</span>
        </li>
      }
    </ul>
  `,
})
export default class Example {
  colors = [
    { color: '#6699cc', caption: '#6699cc' },
    { color: 'rgb(229 72 77 / 0.5)', caption: 'Red at 50%' },
    { color: null, caption: 'None' },
  ]
}
