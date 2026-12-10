<script lang="ts">
  import { Toggle } from '../../src/toggle'
  import { ToggleGroup } from '../../src/toggle-group'

  let {
    values = ['one', 'two', 'three'],
    disabledValue,
    renderToggle = false,
    ...props
  }: {
    values?: string[]
    disabledValue?: string
    /** Renders each toggle through a `render` snippet that spreads the props. */
    renderToggle?: boolean
    [key: string]: unknown
  } = $props()
</script>

<ToggleGroup data-testid="group" {...props}>
  {#each values as value (value)}
    {#if renderToggle}
      <Toggle {value} data-testid={value}>
        {#snippet render(toggleProps)}
          <button {...toggleProps} data-rendered=""></button>
        {/snippet}
      </Toggle>
    {:else}
      <Toggle {value} disabled={value === disabledValue} data-testid={value}>{value}</Toggle>
    {/if}
  {/each}
</ToggleGroup>
<button type="button" data-testid="outside">Outside</button>
