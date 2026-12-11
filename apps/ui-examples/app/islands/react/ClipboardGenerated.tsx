import * as React from 'react'
import { Clipboard } from '@hamur/ui-react/clipboard'

export default function ClipboardGeneratedExample() {
  const next = React.useRef(1042)
  const [ticket, setTicket] = React.useState('none issued')
  const [status, setStatus] = React.useState('idle')
  const issue = () => {
    const text = `TICKET-${next.current}`
    next.current += 1
    setTicket(text)
    return text
  }
  return (
    <div className="stack">
      <Clipboard.Root
        className="clipboard"
        value={issue}
        onStatusChange={(value) => setStatus(value)}
      >
        <Clipboard.Trigger className="button">
          <Clipboard.Indicator className="clipboard-indicator clipboard-indicator-start">
            <svg className="clipboard-icon-copy" width="16" height="16" viewBox="0 0 24 24">
              <rect width="14" height="14" x="8" y="8" rx="2" />
              <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
            </svg>
            <svg className="clipboard-icon-copied" width="16" height="16" viewBox="0 0 24 24">
              <path d="M20 6 9 17l-5-5" />
            </svg>
            <svg className="clipboard-icon-failed" width="16" height="16" viewBox="0 0 24 24">
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </Clipboard.Indicator>
          Copy a new ticket number
        </Clipboard.Trigger>
      </Clipboard.Root>
      <p className="muted clipboard-log">
        {ticket} · {status}
      </p>
    </div>
  )
}
