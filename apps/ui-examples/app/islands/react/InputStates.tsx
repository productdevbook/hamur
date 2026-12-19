import { Field } from '@hamur/ui-react/field'
import { Input } from '@hamur/ui-react/input'
import { play } from './_play'

export default function InputStatesExample() {
  return (
    <Field.Root name="nickname" className="field input-states">
      <Field.Label>Nickname</Field.Label>
      <Input className="input" placeholder="What should we call you?" {...play('Input')} />
      <ul className="input-state-list" aria-label="Input states">
        <li className="input-state input-state-focused">Focused</li>
        <li className="input-state input-state-filled">Filled</li>
        <li className="input-state input-state-touched">Touched</li>
        <li className="input-state input-state-dirty">Dirty</li>
      </ul>
    </Field.Root>
  )
}
