import { useState } from 'react'
import { ListDetail } from '@hamur/ui-react/list-detail'
import type { ListDetailRootChangeEventDetails } from '@hamur/ui-react/list-detail'
import { play } from './_play'

const MAILS = [
  {
    id: 'ada',
    sender: 'Ada Lovelace',
    subject: 'Engine notes',
    text: 'The notes on the engine are ready. Read the last table first.',
  },
  {
    id: 'grace',
    sender: 'Grace Hopper',
    subject: 'Found the fault',
    text: 'It was a moth in a relay. It is taped into the log book now.',
  },
  {
    id: 'alan',
    sender: 'Alan Turing',
    subject: 'Lunch on Friday',
    text: 'Friday at one, the usual table. Bring the chess set.',
  },
]

export default function ListDetailRouterExample() {
  // A router of its own, so the page's address stays; an app uses the History API or its router.
  const [entries, setEntries] = useState(['/mail'])
  const path = entries[entries.length - 1]
  const value = path.split('/')[2] ?? null
  const mail = MAILS.find((entry) => entry.id === value)

  const back = () => setEntries((list) => (list.length > 1 ? list.slice(0, -1) : ['/mail']))
  const go = (next: string | null, details: ListDetailRootChangeEventDetails) => {
    details.event.preventDefault()
    if (next === null) back()
    else setEntries((list) => [...list, `/mail/${next}`])
  }

  return (
    <div className="list-detail-box">
      <div className="list-detail-address">
        <span className="list-detail-path">{path}</span>
        <button type="button" className="button" disabled={entries.length === 1} onClick={back}>
          Browser back
        </button>
        <button type="button" className="button" onClick={() => setEntries(['/mail/grace'])}>
          Open a deep link
        </button>
      </div>
      <ListDetail.Root
        className="list-detail"
        value={value}
        {...play('Root', { onValueChange: go })}
      >
        <ListDetail.List className="list-detail-list" {...play('List')}>
          <ul className="list-detail-rows">
            {MAILS.map((entry) => (
              <li key={entry.id}>
                <ListDetail.Item
                  className="list-detail-item list-detail-link"
                  value={entry.id}
                  nativeButton={false}
                  render={<a href={`#/mail/${entry.id}`} />}
                  {...play('Item')}
                >
                  <span className="list-detail-sender">{entry.sender}</span>
                  <span className="list-detail-subject">{entry.subject}</span>
                </ListDetail.Item>
              </li>
            ))}
          </ul>
        </ListDetail.List>
        <ListDetail.Detail className="list-detail-detail" {...play('Detail')}>
          <ListDetail.Back
            className="list-detail-back"
            nativeButton={false}
            render={<a href="#/mail" />}
            {...play('Back')}
          >
            Back
          </ListDetail.Back>
          {mail ? (
            <>
              <ListDetail.Title className="list-detail-title" {...play('Title')}>
                {mail.subject}
              </ListDetail.Title>
              <p className="list-detail-body">{mail.text}</p>
            </>
          ) : null}
          <ListDetail.Empty className="list-detail-empty" {...play('Empty')}>
            Pick a message.
          </ListDetail.Empty>
        </ListDetail.Detail>
      </ListDetail.Root>
    </div>
  )
}
