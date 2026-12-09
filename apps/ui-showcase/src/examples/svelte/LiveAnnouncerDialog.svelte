<script lang="ts">
  import { LiveAnnouncer, announce } from '@hamur/ui-svelte/live-announcer'
  import { play } from '../play'

  let dialog = $state<HTMLDialogElement>()
  let said = $state('Nothing yet')

  function save() {
    announce('Draft saved')
    said = 'Draft saved'
  }
</script>

<div class="stack">
  <button class="button" type="button" onclick={() => dialog?.showModal()}>Open dialog</button>
  <dialog bind:this={dialog} class="la-dialog" aria-labelledby="la-dialog-title">
    <LiveAnnouncer {...play('LiveAnnouncer')} />
    <h2 id="la-dialog-title" class="dialog-title">Draft</h2>
    <p class="muted">Announced: <span class="la-said">{said}</span></p>
    <form method="dialog" class="actions">
      <button class="button" type="button" onclick={save}>Save draft</button>
      <button class="button">Close</button>
    </form>
  </dialog>
</div>
