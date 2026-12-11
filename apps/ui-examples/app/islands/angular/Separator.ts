import { Component } from '@angular/core'
import { Separator } from '@hamur/ui-angular/separator'

@Component({
  selector: 'separator-example',
  imports: [Separator],
  template: `
    <div class="stack">
      <div>
        <strong>Base UI</strong>
        <p class="muted">An unstyled component library.</p>
      </div>
      <div hamurSeparator class="separator"></div>
      <div class="row separated">
        <span>Docs</span>
        <div hamurSeparator class="separator" orientation="vertical"></div>
        <span>Components</span>
        <div hamurSeparator class="separator" orientation="vertical"></div>
        <span>Releases</span>
      </div>
    </div>
  `,
})
export default class Example {}
