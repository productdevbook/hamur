import { createSignal } from 'solid-js'
import { Input } from '@hamur/ui-solid/input'
import { play } from '../play'

export default function InputExample() {
  const [value, setValue] = createSignal('')
  return (
    <div class="stack">
      <Input
        class="input"
        aria-label="Name"
        placeholder="Your name"
        {...play('Input', { onValueChange: (next: string) => setValue(next) })}
      />
      <Input
        class="input"
        aria-label="Disabled"
        placeholder="Disabled"
        disabled
        {...play('Input')}
      />
      <p class="muted">You typed: {value()}</p>
    </div>
  )
}
