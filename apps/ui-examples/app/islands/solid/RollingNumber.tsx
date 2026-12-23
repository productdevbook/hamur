import { createSignal } from 'solid-js'
import { RollingNumber } from '@hamur/ui-solid/rolling-number'
import { play } from './_play'

const dollars: Intl.NumberFormatOptions = { style: 'currency', currency: 'USD' }

export default function RollingNumberExample() {
  const [seats, setSeats] = createSignal(4)

  return (
    <div class="rolling-number-demo">
      <div class="rolling-number-row">
        <button
          type="button"
          class="button"
          aria-label="Remove a seat"
          aria-disabled={seats() === 1 ? 'true' : 'false'}
          onClick={() => setSeats((count) => Math.max(1, count - 1))}
        >
          −
        </button>
        <span>
          <RollingNumber class="rolling-number" value={seats()} locale="en-US" {...play('RollingNumber')} />{' '}
          {seats() === 1 ? 'seat' : 'seats'}
        </span>
        <button
          type="button"
          class="button"
          aria-label="Add a seat"
          onClick={() => setSeats((count) => count + 1)}
        >
          +
        </button>
      </div>
      <p class="rolling-number-row">
        <span>Total per month</span>
        <RollingNumber
          class="rolling-number rolling-number-large"
          value={seats() * 12.5}
          locale="en-US"
          format={dollars}
          announce
          {...play('RollingNumber')}
        />
      </p>
    </div>
  )
}
