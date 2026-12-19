import { Component } from '@angular/core'
import { Separator } from '@hamur/ui-angular/separator'

@Component({
  selector: 'separator-labelled-example',
  imports: [Separator],
  template: `
    <div class="stack">
      <button type="button" class="button">Sign in with a passkey</button>
      <div class="separator-or">
        <div hamurSeparator class="separator"></div>
        <span class="muted">or</span>
        <div hamurSeparator class="separator"></div>
      </div>
      <button type="button" class="button">Send a sign-in link</button>
    </div>
  `,
})
export default class Example {}
