<script lang="ts">
  import { isValidHotkey, registerHotkey } from '@hamur/ui-svelte/hotkeys'

  let enabled = $state(true)
  let hotkey = $state('?')
  let open = $state(false)
  const valid = $derived(isValidHotkey(hotkey))

  $effect(() => {
    if (!enabled || !valid) return
    return registerHotkey(hotkey, () => (open = !open))
  })
</script>

<div class="stack">
  <label class="row">
    <input type="checkbox" bind:checked={enabled} />
    Single-character shortcuts
  </label>
  <div class="field">
    <label for="hotkeys-help-key">Help shortcut</label>
    <input id="hotkeys-help-key" class="input" bind:value={hotkey} />
    {#if !valid}<span class="error">Not a valid hotkey</span>{/if}
  </div>
  <p class="muted">Help is {open ? 'open' : 'closed'}</p>
</div>
