<script lang="ts">
  import { FocusTrap } from '../../src/focus-trap'

  let {
    trap = {},
    renderTrap = false,
    attach,
    record,
    outsideItem,
  }: Record<string, any> = $props()

  let region = $state<HTMLElement | null>(null)
  let target = $state<HTMLElement | null>(null)
  $effect(() => record?.('region', region))
</script>

{#snippet custom(props: Record<string, any>, state: Record<string, any>)}
  <section {...props} data-rendered-active={String(state.active)} data-rendered-modal={String(state.modal)}>
    {@render props.children?.()}
  </section>
{/snippet}

<button type="button" data-testid="before">Before</button>
<button type="button" data-testid="toolbar" bind:this={target}>Toolbar</button>
{#if renderTrap}
  <FocusTrap data-testid="trap" render={custom} bind:ref={region} {...trap}>
    <input data-testid="name" />
    <button type="button" data-testid="save">Save</button>
  </FocusTrap>
{:else}
  <FocusTrap
    data-testid="trap"
    bind:ref={region}
    {...trap}
    inside={outsideItem ? () => [target] : trap.inside}
    {@attach (node: HTMLElement) => attach?.(node)}
  >
    <input data-testid="name" />
    <button type="button" data-testid="save">Save</button>
  </FocusTrap>
{/if}
<button type="button" data-testid="after">After</button>
