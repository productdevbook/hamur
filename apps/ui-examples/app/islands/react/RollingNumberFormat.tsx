import { useState } from 'react'
import { RollingNumber } from '@hamur/ui-react/rolling-number'
import { play } from './_play'

const compact: Intl.NumberFormatOptions = { notation: 'compact', maximumFractionDigits: 1 }
const euros: Intl.NumberFormatOptions = { style: 'currency', currency: 'EUR' }
const percent: Intl.NumberFormatOptions = { style: 'percent' }

const weeks = [
  { followers: 12800, sales: 1299.5, returning: 0.42, visits: 1234567 },
  { followers: 13200, sales: 999, returning: 0.57, visits: 1300002 },
  { followers: 1200000, sales: 10450.9, returning: 0.39, visits: 999999 },
]

export default function RollingNumberFormatExample() {
  const [index, setIndex] = useState(0)
  const week = weeks[index]

  return (
    <div className="rolling-number-demo">
      <dl className="rolling-number-list">
        <div className="rolling-number-row">
          <dt>Followers</dt>
          <dd>
            <RollingNumber className="rolling-number" value={week.followers} locale="en-US" format={compact} {...play('RollingNumber')} />
          </dd>
        </div>
        <div className="rolling-number-row">
          <dt>Sales in Germany</dt>
          <dd>
            <RollingNumber className="rolling-number" value={week.sales} locale="de-DE" format={euros} {...play('RollingNumber')} />
          </dd>
        </div>
        <div className="rolling-number-row">
          <dt>Returning readers</dt>
          <dd>
            <RollingNumber className="rolling-number" value={week.returning} locale="en-US" format={percent} {...play('RollingNumber')} />
          </dd>
        </div>
        <div className="rolling-number-row">
          <dt>Visits in India</dt>
          <dd>
            <RollingNumber className="rolling-number" value={week.visits} locale="en-IN" {...play('RollingNumber')} />
          </dd>
        </div>
      </dl>
      <button type="button" className="button" onClick={() => setIndex((at) => (at + 1) % weeks.length)}>
        Next week
      </button>
    </div>
  )
}
