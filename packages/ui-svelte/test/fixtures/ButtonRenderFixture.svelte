<script lang="ts">
  import { Button } from '../../src/button'

  let {
    seen = [] as unknown[],
    ...props
  }: { seen?: unknown[]; [key: string]: unknown } = $props()
  let ref = $state<HTMLElement | null>(null)
  $effect(() => {
    seen.push(ref)
  })
</script>

<Button
  bind:ref
  nativeButton={false}
  class={(state) => (state.disabled ? 'off' : 'on')}
  style={{ color: 'red' }}
  data-custom="yes"
  onclick={() => seen.push('user-click')}
  {...props}
>
  {#snippet render(elementProps, state)}
    <span {...elementProps} data-render-state={String(state.disabled)}>Go</span>
  {/snippet}
</Button>
