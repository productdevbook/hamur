import { createSignal, onCleanup } from 'solid-js'
import { RollingNumber } from '@hamur/ui-solid/rolling-number'
import { play } from './_play'

const dollars: Intl.NumberFormatOptions = { style: 'currency', currency: 'USD' }
const quotes = [184.2, 184.95, 184.6, 186.1, 199.99, 200.05, 198.4, 185.7]

export default function RollingNumberLiveExample() {
  const [running, setRunning] = createSignal(false)
  const [tick, setTick] = createSignal(0)
  let timer: ReturnType<typeof setInterval> | undefined
  onCleanup(() => clearInterval(timer))

  const toggle = () => {
    clearInterval(timer)
    if (!running()) timer = setInterval(() => setTick((at) => (at + 1) % quotes.length), 1500)
    setRunning(!running())
  }

  return (
    <div class="rolling-number-demo">
      <p class="rolling-number-row">
        <span>Share price</span>
        <RollingNumber
          class="rolling-number rolling-number-large rolling-number-tinted"
          value={quotes[tick()]}
          locale="en-US"
          format={dollars}
          {...play('RollingNumber')}
        />
      </p>
      <button type="button" class="button" onClick={toggle}>
        {running() ? 'Pause updates' : 'Start updates'}
      </button>
    </div>
  )
}
