<script lang="ts">
  import { FocusTrap } from '@hamur/ui-svelte/focus-trap'

  let open = $state(false)
  let confirming = $state(false)
</script>

<div class="stack">
  <button class="button" type="button" onclick={() => {
      confirming = false
      open = true
    }}>Open settings</button>
  {#if open}
    <FocusTrap
      class="focus-trap-region"
      role="group"
      aria-label="Settings"
      onActiveChange={(active: boolean) => {
        if (!active) open = false
      }}
    >
      <h2 class="dialog-title">Settings</h2>
      <label class="row">
        <input type="checkbox" checked />
        Email me a weekly summary
      </label>
      <div class="actions">
        <button class="button" type="button" onclick={() => (confirming = true)}>Reset all</button>
        <button class="button" type="button" onclick={() => (open = false)}>Close</button>
      </div>
      {#if confirming}
        <FocusTrap
          class="focus-trap-region"
          role="group"
          aria-label="Reset all settings?"
          onActiveChange={(active: boolean) => {
            if (!active) confirming = false
          }}
        >
          <p class="muted">Reset all settings? Escape closes this panel first.</p>
          <div class="actions">
            <button class="button" type="button" onclick={() => (confirming = false)}>Keep</button>
            <button class="button danger" type="button" onclick={() => (confirming = false)}>
              Reset
            </button>
          </div>
        </FocusTrap>
      {/if}
    </FocusTrap>
  {/if}
</div>
