import { Component } from '@angular/core'
import { Field } from '@hamur/ui-angular/field'
import { Input } from '@hamur/ui-angular/input'

@Component({
  selector: 'input-states-example',
  imports: [Field, Input],
  template: `
    <div hamurFieldRoot name="nickname" class="field input-states">
      <label hamurFieldLabel>Nickname</label>
      <input hamurInput class="input" placeholder="What should we call you?" />
      <ul class="input-state-list" aria-label="Input states">
        <li class="input-state input-state-focused">Focused</li>
        <li class="input-state input-state-filled">Filled</li>
        <li class="input-state input-state-touched">Touched</li>
        <li class="input-state input-state-dirty">Dirty</li>
      </ul>
    </div>
  `,
})
export default class Example {}
