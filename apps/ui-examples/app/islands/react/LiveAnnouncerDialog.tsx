import * as React from 'react'
import { LiveAnnouncer, announce } from '@hamur/ui-react/live-announcer'
import { play } from './_play'

export default function LiveAnnouncerDialogExample() {
  const dialog = React.useRef<HTMLDialogElement>(null)
  const [said, setSaid] = React.useState('Nothing yet')
  return (
    <div className="stack">
      <button className="button" type="button" onClick={() => dialog.current?.showModal()}>
        Open dialog
      </button>
      <dialog ref={dialog} className="la-dialog" aria-labelledby="la-dialog-title">
        <LiveAnnouncer {...play('LiveAnnouncer')} />
        <h2 id="la-dialog-title" className="dialog-title">
          Draft
        </h2>
        <p className="muted">
          Announced: <span className="la-said">{said}</span>
        </p>
        <form method="dialog" className="actions">
          <button
            className="button"
            type="button"
            onClick={() => {
              announce('Draft saved')
              setSaid('Draft saved')
            }}
          >
            Save draft
          </button>
          <button className="button">Close</button>
        </form>
      </dialog>
    </div>
  )
}
