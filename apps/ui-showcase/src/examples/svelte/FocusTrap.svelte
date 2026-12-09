<script lang="ts">
  import { FocusTrap } from '@hamur/ui-svelte/focus-trap'
  import { play } from '../play'

  let open = $state(false)
</script>

<div class="stack">
  <button class="button" type="button" onclick={() => (open = true)}>Open panel</button>
  {#if open}
    <div class="backdrop"></div>
    <FocusTrap
      class="focus-trap-panel"
      role="group"
      aria-label="Quick note"
      {...play('FocusTrap', {
        onActiveChange: (active: boolean) => {
          if (!active) open = false
        },
      })}
    >
      <h2 class="dialog-title">Quick note</h2>
      <p class="muted">Tab stays in this panel and the page behind it is inert.</p>
      <label class="field">
        <span class="select-label">Title</span>
        <input class="input" />
      </label>
      <div class="actions">
        <button class="button" type="button" onclick={() => (open = false)}>Cancel</button>
        <button class="button" type="button" onclick={() => (open = false)}>Save</button>
      </div>
    </FocusTrap>
  {/if}
</div>
