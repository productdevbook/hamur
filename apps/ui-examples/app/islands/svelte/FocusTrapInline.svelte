<script lang="ts">
  import { FocusTrap } from '@hamur/ui-svelte/focus-trap'

  let editing = $state(false)
  let address = $state('12 Harbour Street, Leith')
  let draft = $state('')
</script>

<div class="stack">
  <div class="row focus-trap-summary">
    <span>{address}</span>
    <button
      class="button"
      type="button"
      onclick={() => {
        draft = address
        editing = true
      }}
    >
      Edit address
    </button>
  </div>
  <FocusTrap
    class="focus-trap-region"
    modal={false}
    active={editing}
    onActiveChange={(active: boolean) => (editing = active)}
    hidden={!editing}
  >
    <form
      class="stack"
      onsubmit={(event) => {
        event.preventDefault()
        address = draft
        editing = false
      }}
    >
      <label class="field">
        <span class="select-label">Address</span>
        <input class="input" bind:value={draft} />
      </label>
      <div class="actions">
        <button class="button" type="button" onclick={() => (editing = false)}>Cancel</button>
        <button class="button" type="submit">Save</button>
      </div>
    </form>
  </FocusTrap>
  <p class="muted">
    While editing, Tab wraps inside the form; the rest of the page still takes a click.
  </p>
</div>
