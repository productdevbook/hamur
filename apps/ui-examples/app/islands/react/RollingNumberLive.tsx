import { useEffect, useState } from 'react'
import { RollingNumber } from '@hamur/ui-react/rolling-number'
import { play } from './_play'

const dollars: Intl.NumberFormatOptions = { style: 'currency', currency: 'USD' }
const quotes = [184.2, 184.95, 184.6, 186.1, 199.99, 200.05, 198.4, 185.7]

export default function RollingNumberLiveExample() {
  const [running, setRunning] = useState(false)
  const [tick, setTick] = useState(0)

  useEffect(() => {
    if (!running) return
    const timer = setInterval(() => setTick((at) => (at + 1) % quotes.length), 1500)
    return () => clearInterval(timer)
  }, [running])

  return (
    <div className="rolling-number-demo">
      <p className="rolling-number-row">
        <span>Share price</span>
        <RollingNumber
          className="rolling-number rolling-number-large rolling-number-tinted"
          value={quotes[tick]}
          locale="en-US"
          format={dollars}
          {...play('RollingNumber')}
        />
      </p>
      <button type="button" className="button" onClick={() => setRunning(!running)}>
        {running ? 'Pause updates' : 'Start updates'}
      </button>
    </div>
  )
}
