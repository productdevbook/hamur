import * as React from 'react'
import { LiveAnnouncer, announce } from '@hamur/ui-react/live-announcer'
import { play } from '../play'

export default function LiveAnnouncerExample() {
  const [items, setItems] = React.useState<string[]>([])
  const [said, setSaid] = React.useState('Nothing yet')
  return (
    <div className="stack">
      <LiveAnnouncer {...play('LiveAnnouncer')} />
      <div className="actions">
        <button
          className="button"
          type="button"
          onClick={() => {
            setItems((list) => [...list, `Item ${list.length + 1}`])
            announce('Item added')
            setSaid('Item added (polite)')
          }}
        >
          Add item
        </button>
        <button
          className="button danger"
          type="button"
          onClick={() => {
            announce('Could not add item', { politeness: 'assertive' })
            setSaid('Could not add item (assertive)')
          }}
        >
          Add with error
        </button>
      </div>
      <ul className="la-list">
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
      <p className="muted">
        Announced: <span className="la-said">{said}</span>
      </p>
    </div>
  )
}
