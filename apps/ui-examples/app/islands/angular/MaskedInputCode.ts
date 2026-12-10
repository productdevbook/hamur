import { Component } from '@angular/core'
import { Field } from '@hamur/ui-angular/field'
import { MaskedInput } from '@hamur/ui-angular/masked-input'

@Component({
  selector: 'masked-input-code-example',
  imports: [Field, MaskedInput],
  template: `
    <div hamurFieldRoot name="gift-card" class="field">
      <label hamurFieldLabel>Gift card code</label>
      <div
        hamurMaskedInputRoot
        class="masked-input"
        mask="AAAA-AAAA-AAAA"
        [tokens]="tokens"
        overwrite
      >
        <input hamurMaskedInputInput class="input masked-input-input" autocomplete="off" />
        <span hamurMaskedInputGuide class="masked-input-guide"></span>
      </div>
      <p hamurFieldDescription class="muted">
        12 letters or digits, on the back of the card. Typing replaces the character after the
        cursor.
      </p>
    </div>
  `,
})
export default class Example {
  tokens = {
    A: { pattern: /[A-Z0-9]/, transform: (char: string) => char.toUpperCase() },
  }
}
