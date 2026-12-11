<script lang="ts">
  import { getHotkeyKeys, registerHotkey } from '@hamur/ui-svelte/hotkeys'

  const glyphs: Record<string, string> = { Meta: '⌘', Control: 'Ctrl' }
  const keys = getHotkeyKeys('Mod+S')[0]
  const shortcut = keys.map((key) => glyphs[key] ?? key).join(keys.includes('Meta') ? '' : '+')

  let button = $state<HTMLButtonElement>()
  let count = $state(0)

  function save() {
    count += 1
  }

  $effect(() => registerHotkey('Mod+S', save, { control: button }))
</script>

<div class="stack">
  <div class="row">
    <button bind:this={button} class="button" type="button" onclick={save}>
      Save <kbd aria-hidden="true">{shortcut}</kbd>
    </button>
  </div>
  <p class="muted">Saved {count} times</p>
</div>
