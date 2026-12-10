<script lang="ts">
  import { Dialog } from '../../src/dialog'
  import { FloatingPanel } from '../../src/floating-panel'

  let { outer = 'dialog' }: { outer?: 'dialog' | 'panel' } = $props()
  // svelte-ignore state_referenced_locally
  const Outer: any = outer === 'dialog' ? Dialog : FloatingPanel
  // svelte-ignore state_referenced_locally
  const Inner: any = outer === 'dialog' ? FloatingPanel : Dialog
</script>

<Outer.Root defaultOpen>
  <Outer.Portal>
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
  </Outer.Portal>
</Outer.Root>
