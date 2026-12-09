<script lang="ts">
  import { Dialog } from '../../src/dialog'
  import { Drawer } from '../../src/drawer'

  let { outer = 'drawer' }: { outer?: 'drawer' | 'dialog' } = $props()
  // svelte-ignore state_referenced_locally
  const Outer: any = outer === 'drawer' ? Drawer : Dialog
  // svelte-ignore state_referenced_locally
  const Inner: any = outer === 'drawer' ? Dialog : Drawer
</script>

{#snippet inner()}
  <Outer.Popup data-testid="outer">
    <Inner.Root>
      <Inner.Trigger data-testid="inner-trigger">Open inner</Inner.Trigger>
      <Inner.Portal>
        <Inner.Popup data-testid="inner">
          <Inner.Close data-testid="inner-close">Close inner</Inner.Close>
        </Inner.Popup>
      </Inner.Portal>
    </Inner.Root>
  </Outer.Popup>
{/snippet}

<Outer.Root defaultOpen>
  <Outer.Portal>
    {#if outer === 'drawer'}
      <Outer.Viewport
        data-testid="outer-viewport"
        class={(state: any) => (state.nestedDialogOpen ? 'nested-dialog' : 'no-nested')}
      >
        {@render inner()}
      </Outer.Viewport>
    {:else}
      {@render inner()}
    {/if}
  </Outer.Portal>
</Outer.Root>
