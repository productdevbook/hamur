<script lang="ts" module>
  import { createColorMode, useColorMode } from '@hamur/ui-svelte/color-mode'

  const colorMode = createColorMode({ storageKey: 'color-mode-toggle', darkClass: null })
</script>

<script lang="ts">
  import { Toggle } from '@hamur/ui-svelte/toggle'

  const color = useColorMode(colorMode)
</script>

<div class="stack">
  <div class="row">
    <Toggle
      class="toggle"
      pressed={color.mode === 'dark'}
      onPressedChange={(pressed: boolean) => color.setPreference(pressed ? 'dark' : 'light')}
      disabled={color.forced}
    >
      Dark mode
    </Toggle>
  </div>
  <p class="color-mode-card" data-mode={color.mode}>
    {color.mode ? `Showing ${color.mode} mode` : 'Waiting for the system setting'}
  </p>
</div>
