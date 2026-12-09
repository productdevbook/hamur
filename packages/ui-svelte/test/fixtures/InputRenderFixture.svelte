<script lang="ts">
  import { untrack } from 'svelte'
  import { Input } from '../../src/input'

  let { record = (_: unknown) => {}, ...props }: { record?: (value: unknown) => void; [key: string]: unknown } = $props()
  let ref = $state<HTMLElement | null>(null)
  $effect(() => {
    const element = ref
    untrack(() => record(element))
  })
</script>

<Input
  bind:ref
  class={(state) => (state.disabled ? 'off' : 'on')}
  style={{ color: 'red' }}
  data-custom="yes"
  oninput={() => record('user-input')}
  {...props}
/>
