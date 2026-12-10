<script lang="ts">
  import { untrack } from 'svelte'
  import { Collapsible } from '../../src/collapsible'

  let {
    root = {},
    trigger = {},
    panel = {},
    renderPart = '',
    record = (_: string, __: unknown) => {},
  }: {
    root?: Record<string, any>
    trigger?: Record<string, any>
    panel?: Record<string, any>
    renderPart?: string
    record?: (name: string, value: unknown) => void
  } = $props()
  let refs = $state<Record<string, HTMLElement | null>>({ root: null, trigger: null, panel: null })
  $effect(() => {
    const current = { ...refs }
    untrack(() => record('refs', current))
  })
</script>

{#snippet custom(props: Record<string, any>, state: any)}
  <i data-rendered={String(state.open)} {...props}>{@render props.children?.()}</i>
{/snippet}
{#snippet customSpan(props: Record<string, any>)}
  <span {...props}>{@render props.children?.()}</span>
{/snippet}

<Collapsible.Root data-testid="root" bind:ref={refs.root} render={renderPart === 'root' ? custom : undefined} {...root}>
  <Collapsible.Trigger data-testid="trigger" bind:ref={refs.trigger} render={renderPart === 'trigger' ? custom : renderPart === 'span' ? customSpan : undefined} {...trigger}>Toggle</Collapsible.Trigger>
  <Collapsible.Panel data-testid="panel" bind:ref={refs.panel} render={renderPart === 'panel' ? custom : undefined} {...panel}>Panel content</Collapsible.Panel>
</Collapsible.Root>
