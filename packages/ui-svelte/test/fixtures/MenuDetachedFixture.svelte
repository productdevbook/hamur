<script lang="ts">
  import { Menu } from '../../src/menu'

  let { exposeHandle, two = false }: { exposeHandle?: (handle: any) => void; two?: boolean } =
    $props()
  const handle = Menu.createHandle<string>()
  // svelte-ignore state_referenced_locally
  exposeHandle?.(handle)
</script>

<div>
  <Menu.Trigger {handle} id="one" payload="first" data-testid="one">One</Menu.Trigger>
  {#if two}
    <Menu.Trigger {handle} id="two" payload="second" data-testid="two">Two</Menu.Trigger>
  {/if}
  <Menu.Root {handle}>
    {#snippet children({ payload })}
      <Menu.Portal>
        <Menu.Positioner>
          <Menu.Popup data-testid="popup">
            <Menu.Item data-testid={`Item ${payload}`}>{`Item ${payload}`}</Menu.Item>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    {/snippet}
  </Menu.Root>
</div>
