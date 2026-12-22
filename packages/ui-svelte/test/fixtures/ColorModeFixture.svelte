<script lang="ts">
  import { useColorMode } from '../../src/color-mode'
  import type { ColorMode } from '../../src/color-mode'

  let { colorMode }: { colorMode: ColorMode } = $props()

  // svelte-ignore state_referenced_locally
  const state = useColorMode(colorMode, { serverPreference: 'dark' })
</script>

<button type="button" onclick={() => state.setPreference('system')}>
  {state.preference} {state.mode}
</button>
