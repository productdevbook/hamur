<script lang="ts">
  import { Accordion } from '../../src/accordion'

  let {
    variant = 'accordion',
    values = ['a', 'b', 'c'],
    root = {},
    item = {},
    header = {},
    trigger = {},
    panel = {},
    refs = $bindable({}),
  }: Record<string, any> = $props()
</script>

{#if variant === 'accordion'}
  <Accordion.Root data-testid="root" bind:ref={refs.root} {...root}>
    {#each values as value (value)}
      <Accordion.Item
        {value}
        data-testid={`item-${value}`}
        bind:ref={refs[`item-${value}`]}
        {...item[value] ?? {}}
      >
        <Accordion.Header
          data-testid={`header-${value}`}
          bind:ref={refs[`header-${value}`]}
          {...header[value] ?? {}}
        >
          <Accordion.Trigger
            data-testid={`trigger-${value}`}
            bind:ref={refs[`trigger-${value}`]}
            {...trigger[value] ?? {}}
          >
            {value}
          </Accordion.Trigger>
        </Accordion.Header>
        <Accordion.Panel
          data-testid={`panel-${value}`}
          bind:ref={refs[`panel-${value}`]}
          {...panel[value] ?? {}}
        >
          Panel {value}
        </Accordion.Panel>
      </Accordion.Item>
    {/each}
  </Accordion.Root>
{:else if variant === 'no-value'}
  <Accordion.Root data-testid="root">
    <Accordion.Item data-testid="item-0">
      <Accordion.Header>
        <Accordion.Trigger data-testid="trigger-0">T</Accordion.Trigger>
      </Accordion.Header>
      <Accordion.Panel data-testid="panel-0">P</Accordion.Panel>
    </Accordion.Item>
  </Accordion.Root>
{:else if variant === 'render'}
  <Accordion.Root data-testid="root" {...root}>
    <Accordion.Item value="a" data-testid="item-a">
      {#snippet render(props: Record<string, any>, state: Record<string, any>)}
        <section {...props} data-seen={`${state.open}-${state.index}-${state.disabled}`}>
          <Accordion.Header>
            <Accordion.Trigger data-testid="trigger-a">T</Accordion.Trigger>
          </Accordion.Header>
        </section>
      {/snippet}
    </Accordion.Item>
  </Accordion.Root>
{:else if variant === 'outside-root'}
  <Accordion.Item value="a">
    <Accordion.Trigger>T</Accordion.Trigger>
  </Accordion.Item>
{:else if variant === 'outside-item'}
  <Accordion.Root>
    <Accordion.Trigger>T</Accordion.Trigger>
  </Accordion.Root>
{/if}
