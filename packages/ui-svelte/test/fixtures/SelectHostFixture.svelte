<script lang="ts">
  import { Select } from '../../src/select'

  let {
    rootProps = {},
    alignItemWithTrigger = true,
  }: { rootProps?: Record<string, any>; alignItemWithTrigger?: boolean } = $props()

  let host: HTMLElement | undefined = $state()
</script>

<!-- The popup portals into the element the Select is declared in, before the hidden input. -->
<button data-testid="before">Before</button>
<div bind:this={host} data-testid="host">
  <Select.Root modal={false} {...rootProps}>
    <Select.Trigger data-testid="trigger">
      <Select.Value data-testid="value" />
    </Select.Trigger>
    {#if host}
      <Select.Portal container={host}>
        <Select.Positioner data-testid="positioner" sideOffset={4} {alignItemWithTrigger}>
          <Select.Popup data-testid="popup">
            <Select.Arrow />
            <Select.List>
              <Select.Item value="a">a</Select.Item>
              <Select.Item value="b">b</Select.Item>
            </Select.List>
          </Select.Popup>
        </Select.Positioner>
      </Select.Portal>
    {/if}
  </Select.Root>
</div>
