<script lang="ts">
  import { Toggle } from '../../src/toggle'

  let {
    seen = [] as unknown[],
    ...props
  }: { seen?: unknown[]; [key: string]: unknown } = $props()
  let ref = $state<HTMLElement | null>(null)
  $effect(() => {
    seen.push(ref)
  })
</script>

<Toggle
  bind:ref
  nativeButton={false}
  class={(state) => (state.pressed ? 'on' : 'off')}
  style={{ color: 'red' }}
  data-custom="yes"
  onclick={() => seen.push('user-click')}
  {...props}
>
  {#snippet render(elementProps, state)}
    <span {...elementProps} data-render-state={String(state.pressed)}>Go</span>
  {/snippet}
</Toggle>
