<script lang="ts">
  import { Toggle } from '../../src/toggle'
  import { ToggleGroup } from '../../src/toggle-group'
  import { Toolbar } from '../../src/toolbar'
</script>

<Toolbar.Root data-testid="root">
  <ToggleGroup data-testid="group">
    <Toolbar.Button data-testid="one" value="one">
      {#snippet render(buttonProps)}
        <Toggle {...buttonProps}>One</Toggle>
      {/snippet}
    </Toolbar.Button>
    <Toolbar.Button data-testid="two" value="two">
      {#snippet render(buttonProps)}
        <Toggle {...buttonProps}>Two</Toggle>
      {/snippet}
    </Toolbar.Button>
  </ToggleGroup>
</Toolbar.Root>
