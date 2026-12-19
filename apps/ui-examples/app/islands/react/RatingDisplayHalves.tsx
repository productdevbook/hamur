import { RatingDisplay } from '@hamur/ui-react/rating-display'
import { play } from './_play'

const rows = [
  { name: 'Trail shoes', value: 4.5, max: 5, note: '212 reviews' },
  { name: 'Rain jacket', value: 3.5, max: 5, note: '64 reviews' },
  { name: 'Route difficulty', value: 2, max: 3, note: 'Moderate' },
]

export default function RatingDisplayHalvesExample() {
  return (
    <div className="stack">
      {rows.map((row) => (
        <div key={row.name} className="rating-summary">
          <strong className="rating-name">{row.name}</strong>
          <RatingDisplay.Root className="rating" value={row.value} max={row.max} {...play('Root')}>
            {Array.from({ length: row.max }, (_, index) => (
              <RatingDisplay.Item
                key={index}
                index={index + 1}
                className="rating-item"
                {...play('Item')}
              />
            ))}
          </RatingDisplay.Root>
          <p className="muted">{row.note}</p>
        </div>
      ))}
    </div>
  )
}
