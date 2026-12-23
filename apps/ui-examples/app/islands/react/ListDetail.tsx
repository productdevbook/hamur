import { useState } from 'react'
import { ListDetail } from '@hamur/ui-react/list-detail'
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

export default function ListDetailExample() {
  const [value, setValue] = useState<string | null>(null)
  const mail = MAILS.find((entry) => entry.id === value)

  return (
    <div className="list-detail-box">
      <ListDetail.Root
        className="list-detail"
        value={value}
        {...play('Root', { onValueChange: setValue })}
      >
        <ListDetail.List className="list-detail-list" {...play('List')}>
          <ul className="list-detail-rows">
            {MAILS.map((entry) => (
              <li key={entry.id}>
                <ListDetail.Item className="list-detail-item" value={entry.id} {...play('Item')}>
                  <span className="list-detail-sender">{entry.sender}</span>
                  <span className="list-detail-subject">{entry.subject}</span>
                </ListDetail.Item>
              </li>
            ))}
          </ul>
        </ListDetail.List>
        <ListDetail.Detail className="list-detail-detail" {...play('Detail')}>
          <ListDetail.Back className="list-detail-back" {...play('Back')}>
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
