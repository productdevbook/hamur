<script lang="ts">
  import { Toggle } from '../../src/toggle'
  import { ToggleGroup } from '../../src/toggle-group'
  import { Toolbar } from '../../src/toolbar'
</script>

<Toolbar.Root data-testid="root">
  <Toolbar.Button data-testid="button">Button</Toolbar.Button>
  <Toolbar.Button data-testid="wrapped">
    {#snippet render(buttonProps)}
      <Toggle {...buttonProps} data-testid="wrapped-toggle">Wrapped</Toggle>
    {/snippet}
  </Toolbar.Button>
  <ToggleGroup data-testid="group">
    <Toggle value="a" data-testid="a">A</Toggle>
    <Toggle value="b" disabled data-testid="b">B</Toggle>
    <Toggle value="c" data-testid="c">C</Toggle>
  </ToggleGroup>
</Toolbar.Root>
