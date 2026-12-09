<script lang="ts">
  import { Drawer } from '../../src/drawer'

  let { count }: { count: number } = $props()
</script>

{#each Array.from({ length: count }, (_, index) => index) as index (index)}
  <Drawer.Root>
    <Drawer.Trigger data-testid={`trigger-${index}`}>Open</Drawer.Trigger>
    <Drawer.Portal>
      <Drawer.Popup data-testid={`popup-${index}`}>Content</Drawer.Popup>
    </Drawer.Portal>
  </Drawer.Root>
{/each}
