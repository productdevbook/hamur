<script lang="ts">
  import { Field } from '../../src/field'
  import FloatingPortal from '../../src/internals/FloatingPortal.svelte'
  import { Select } from '../../src/select'

  let {
    rootProps = {},
    items = ['a', 'b'],
    inField = false,
    groupLabel,
    portalled = false,
    iconText,
  }: {
    rootProps?: Record<string, any>
    items?: string[]
    inField?: boolean
    groupLabel?: string | undefined
    /** Renders portalled content inside the popup, outside the list. */
    portalled?: boolean
    /** The icon's own content, in place of its default triangle. */
    iconText?: string | undefined
  } = $props()
</script>

{#snippet select()}
  <Select.Root {...rootProps}>
    <Select.Trigger data-testid="trigger">
      <Select.Value data-testid="value" />
      {#if iconText}
        <Select.Icon data-testid="icon">{iconText}</Select.Icon>
      {:else}
        <Select.Icon data-testid="icon" />
      {/if}
    </Select.Trigger>
    <Select.Portal>
      <Select.Positioner>
        <Select.Popup data-testid="popup">
          <Select.List>
            {#if groupLabel}
              <Select.Group data-testid="group">
                <Select.GroupLabel data-testid="group-label">{groupLabel}</Select.GroupLabel>
                {#each items as item (item)}
                  <Select.Item value={item}>{item}</Select.Item>
                {/each}
              </Select.Group>
            {:else}
              {#each items as item (item)}
                <Select.Item value={item}>
                  <Select.ItemText>{item}</Select.ItemText>
                  <Select.ItemIndicator data-testid={`indicator-${item}`} />
                </Select.Item>
              {/each}
            {/if}
          </Select.List>
          {#if portalled}
            <FloatingPortal><div data-testid="portalled">Portalled content</div></FloatingPortal>
          {/if}
        </Select.Popup>
      </Select.Positioner>
    </Select.Portal>
  </Select.Root>
{/snippet}

{#if inField}
  <Field.Root>{@render select()}</Field.Root>
{:else}
  {@render select()}
{/if}
