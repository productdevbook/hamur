import { createSignal } from 'solid-js'
import { Clipboard } from '@hamur/ui-solid/clipboard'

export default function ClipboardGeneratedExample() {
  let next = 1042
  const [ticket, setTicket] = createSignal('none issued')
  const [status, setStatus] = createSignal('idle')
  const issue = () => {
    const text = `TICKET-${next}`
    next += 1
    setTicket(text)
    return text
  }
  return (
    <div class="stack">
      <Clipboard.Root class="clipboard" value={issue} onStatusChange={(value) => setStatus(value)}>
        <Clipboard.Trigger class="button">
          <Clipboard.Indicator class="clipboard-indicator clipboard-indicator-start">
            <svg class="clipboard-icon-copy" width="16" height="16" viewBox="0 0 24 24">
              <rect width="14" height="14" x="8" y="8" rx="2" />
              <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
            </svg>
            <svg class="clipboard-icon-copied" width="16" height="16" viewBox="0 0 24 24">
              <path d="M20 6 9 17l-5-5" />
            </svg>
            <svg class="clipboard-icon-failed" width="16" height="16" viewBox="0 0 24 24">
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </Clipboard.Indicator>
          Copy a new ticket number
        </Clipboard.Trigger>
      </Clipboard.Root>
      <p class="muted clipboard-log">
        {ticket()} · {status()}
      </p>
    </div>
  )
}
