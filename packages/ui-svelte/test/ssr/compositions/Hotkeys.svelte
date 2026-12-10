<script lang="ts">
  import { onMount } from 'svelte'
  import { registerHotkey } from '../../../src/hotkeys'

  let button: HTMLButtonElement | undefined = $state()

  onMount(() => registerHotkey('Mod+K', () => {}, { control: button }))
</script>

<button type="button" bind:this={button}>Search</button>
