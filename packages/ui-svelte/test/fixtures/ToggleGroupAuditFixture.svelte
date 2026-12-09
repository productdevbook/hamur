<script lang="ts">
  import { DirectionProvider } from '../../src/direction-provider'
  import { Toggle } from '../../src/toggle'
  import { ToggleGroup } from '../../src/toggle-group'
  import { Toolbar } from '../../src/toolbar'

  let {
    variant = 'group',
    group = {},
    toolbar = {},
    toolbarGroup = {},
    direction = 'rtl',
    ref = $bindable(null),
  }: Record<string, any> = $props()
</script>

{#if variant === 'group'}
  <ToggleGroup data-testid="group" bind:ref {...group}>
    <Toggle value="a" data-testid="a">A</Toggle>
    <Toggle value="b" data-testid="b">B</Toggle>
    <Toggle value="c" data-testid="c">C</Toggle>
  </ToggleGroup>
{:else if variant === 'render'}
  <ToggleGroup data-testid="group" {...group}>
    {#snippet render(props: Record<string, any>, state: Record<string, any>)}
      <section {...props} data-seen={`${state.multiple}-${state.disabled}-${state.orientation}`}>
        <Toggle value="a" data-testid="a">A</Toggle>
      </section>
    {/snippet}
  </ToggleGroup>
{:else if variant === 'direction'}
  <DirectionProvider {direction}>
    <ToggleGroup data-testid="group" {...group}>
      <Toggle value="a" data-testid="a">A</Toggle>
      <Toggle value="b" data-testid="b">B</Toggle>
      <Toggle value="c" data-testid="c">C</Toggle>
    </ToggleGroup>
  </DirectionProvider>
{:else if variant === 'toolbar'}
  <Toolbar.Root data-testid="toolbar" {...toolbar}>
    <Toolbar.Group data-testid="toolbar-group" {...toolbarGroup}>
      <ToggleGroup data-testid="group" {...group}>
        <Toggle value="a" data-testid="a">A</Toggle>
        <Toggle value="b" data-testid="b">B</Toggle>
      </ToggleGroup>
    </Toolbar.Group>
    <Toolbar.Button data-testid="button">Button</Toolbar.Button>
  </Toolbar.Root>
{/if}
