<script lang="ts">
  import { Composite } from '../../src/composite'

  let {
    root = {},
    items = [
      { id: 'bold' },
      { id: 'italic' },
      { id: 'underline', disabled: true },
      { id: 'strike', disabled: true, focusableWhenDisabled: false },
    ],
    renderItem = false,
    attach,
    record,
  }: Record<string, any> = $props()

  let rootRef = $state<HTMLElement | null>(null)
  let itemRef = $state<HTMLElement | null>(null)
  $effect(() => {
    record?.('root', rootRef)
    record?.('item', itemRef)
  })
</script>

{#snippet custom(props: Record<string, any>, state: Record<string, any>)}
  <a
    {...props}
    data-rendered-disabled={String(state.disabled)}
    data-rendered-orientation={state.orientation}
  >
    {@render props.children?.()}
  </a>
{/snippet}

<Composite.Root
  data-testid="root"
  role="toolbar"
  bind:ref={rootRef}
  {...root}
  {@attach (node: HTMLElement) => attach?.(node)}
>
  {#each items as { id, label, ...rest }, index (id)}
    {#if renderItem && index === 0}
      <Composite.Item data-testid={id} render={custom} bind:ref={itemRef} {label} {...rest}>
        {id}
      </Composite.Item>
    {:else}
      <Composite.Item data-testid={id} bind:ref={itemRef} {label} {...rest}>{id}</Composite.Item>
    {/if}
  {/each}
</Composite.Root>
