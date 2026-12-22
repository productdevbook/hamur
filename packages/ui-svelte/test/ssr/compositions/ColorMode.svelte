<script lang="ts">
  import { createColorMode, useColorMode } from '../../../src/color-mode'

  const colorMode = createColorMode({ storageKey: null, darkClass: null })
  const state = useColorMode(colorMode, { serverPreference: 'dark' })
</script>

<span>{state.preference} {String(state.mode)}</span>
