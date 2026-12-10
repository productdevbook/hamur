import { Component } from '@angular/core'
import { ColorSwatch } from '@hamur/ui/angular/color-swatch/color-swatch'

// shadcn has no Color Swatch; the content follows the headless Color Swatch's demo.
@Component({
  selector: 'ui-color-swatch-demo',
  imports: [ColorSwatch],
  template: `
    <div class="flex items-center gap-2">
      <div uiColorSwatch color="#ef4444"></div>
      <div uiColorSwatch color="#3366ff"></div>
      <div uiColorSwatch color="#3366ff80"></div>
      <div uiColorSwatch [color]="null"></div>
    </div>
  `,
})
export default class Example {}
