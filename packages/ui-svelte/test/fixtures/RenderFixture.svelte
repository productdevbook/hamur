<script lang="ts">
  import { Switch } from '../../src/switch'

  let { ref = $bindable(null), seen = [] as unknown[] }: { ref?: HTMLElement | null; seen?: unknown[] } =
    $props()
</script>

<Switch.Root
  bind:ref
  nativeButton
  class={(state) => (state.checked ? 'on' : 'off')}
  style={{ color: 'red' }}
  data-custom="yes"
  onclick={() => seen.push('user-click')}
>
  {#snippet render(props, state)}
    <button {...props} data-render-state={String(state.checked)}>
      <Switch.Thumb data-testid="thumb" />
    </button>
  {/snippet}
</Switch.Root>
