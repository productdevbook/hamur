import { Component } from '@angular/core'
import { ColorSwatch } from '@hamur/ui-angular/color-swatch'

@Component({
  selector: 'color-swatch-labels-example',
  imports: [ColorSwatch],
  template: `
    <ul class="color-swatch-list">
      @for (item of colors; track item.caption) {
        <li>
          <div
            hamurColorSwatchRoot
            class="color-swatch color-swatch-large"
            [color]="item.color ?? undefined"
            [labels]="labels"
          ></div>
          <span class="muted">{{ item.caption }}</span>
        </li>
      }
    </ul>
  `,
})
export default class Example {
  labels = {
    colorBlue: 'sky',
    transparentColorName: '{color}, {percent} see-through',
    noColor: 'Not set',
  }
  colors = [
    { color: '#6699cc', caption: 'sky' },
    { color: 'rgb(229 72 77 / 0.5)', caption: 'red, 50% see-through' },
    { color: null, caption: 'Not set' },
  ]
}
