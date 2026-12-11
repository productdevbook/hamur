import * as React from 'react'
import { Clipboard } from '@hamur/ui-react/clipboard'

export default function ClipboardLinkExample() {
  const [status, setStatus] = React.useState('idle')
  return (
    <div className="stack">
      <Clipboard.Root
        className="clipboard clipboard-field"
        value="https://example.com/r/42"
        onStatusChange={(next, details) =>
          setStatus(details.failure ? `${next} · ${details.failure}` : next)
        }
      >
        <Clipboard.Label className="clipboard-label">Share link</Clipboard.Label>
        <Clipboard.Input className="input clipboard-input" />
        <Clipboard.Trigger className="button button-square">
          <Clipboard.Indicator className="clipboard-indicator">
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
        </Clipboard.Trigger>
      </Clipboard.Root>
      <p className="muted clipboard-log">status {status}</p>
    </div>
  )
}
