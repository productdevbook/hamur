import { createSignal } from 'solid-js'
import { Button } from '@hamur/ui-solid/button'
import { play } from './_play'

export default function ButtonExample() {
  const [count, setCount] = createSignal(0)
  return (
    <div class="stack">
      <div class="row">
        <Button class="button" onClick={() => setCount(count() + 1)} {...play('Button')}>
          Save changes
        </Button>
        <Button class="button" disabled {...play('Button')}>
          Disabled
        </Button>
        <Button class="button" disabled focusableWhenDisabled {...play('Button')}>
          Focusable
        </Button>
      </div>
      <p class="muted">Saved {count()} times</p>
    </div>
  )
}
