import { createSignal } from 'solid-js'
import { LiveAnnouncer, announce } from '@hamur/ui-solid/live-announcer'
import { play } from './_play'

export default function LiveAnnouncerDialogExample() {
  let dialog: HTMLDialogElement | undefined
  const [said, setSaid] = createSignal('Nothing yet')
  return (
    <div class="stack">
      <button class="button" type="button" onClick={() => dialog?.showModal()}>
        Open dialog
      </button>
      <dialog ref={dialog} class="la-dialog" aria-labelledby="la-dialog-title">
        <LiveAnnouncer {...play('LiveAnnouncer')} />
        <h2 id="la-dialog-title" class="dialog-title">
          Draft
        </h2>
        <p class="muted">
          Announced: <span class="la-said">{said()}</span>
        </p>
        <form method="dialog" class="actions">
          <button
            class="button"
            type="button"
            onClick={() => {
              announce('Draft saved')
              setSaid('Draft saved')
            }}
          >
            Save draft
          </button>
          <button class="button">Close</button>
        </form>
      </dialog>
    </div>
  )
}
