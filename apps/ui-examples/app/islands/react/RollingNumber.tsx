import { useState } from 'react'
import { RollingNumber } from '@hamur/ui-react/rolling-number'
import { play } from './_play'

const dollars: Intl.NumberFormatOptions = { style: 'currency', currency: 'USD' }

export default function RollingNumberExample() {
  const [seats, setSeats] = useState(4)

  return (
    <div className="rolling-number-demo">
      <div className="rolling-number-row">
        <button
          type="button"
          className="button"
          aria-label="Remove a seat"
          aria-disabled={seats === 1}
          onClick={() => setSeats((count) => Math.max(1, count - 1))}
        >
          −
        </button>
        <span>
          <RollingNumber className="rolling-number" value={seats} locale="en-US" {...play('RollingNumber')} />{' '}
          {seats === 1 ? 'seat' : 'seats'}
        </span>
        <button
          type="button"
          className="button"
          aria-label="Add a seat"
          onClick={() => setSeats((count) => count + 1)}
        >
          +
        </button>
      </div>
      <p className="rolling-number-row">
        <span>Total per month</span>
        <RollingNumber
          className="rolling-number rolling-number-large"
          value={seats * 12.5}
          locale="en-US"
          format={dollars}
          announce
          {...play('RollingNumber')}
        />
      </p>
    </div>
  )
}
