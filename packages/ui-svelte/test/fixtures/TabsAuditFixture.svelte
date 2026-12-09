<script lang="ts">
  import { DirectionProvider } from '../../src/direction-provider'
  import { Tabs } from '../../src/tabs'

  let {
    variant = 'tabs',
    values = ['a', 'b', 'c'],
    root = {},
    list = {},
    tab = {},
    panel = {},
    indicator = false,
    refs = $bindable({}),
  }: Record<string, any> = $props()
</script>

{#snippet content()}
  <Tabs.List data-testid="list" bind:ref={refs.list} {...list}>
    {#each values as value (value)}
      <Tabs.Tab
        {value}
        data-testid={`tab-${value}`}
        bind:ref={refs[`tab-${value}`]}
        {...tab[value] ?? {}}
      >
        {value}
      </Tabs.Tab>
    {/each}
    {#if indicator}
      <Tabs.Indicator data-testid="indicator" bind:ref={refs.indicator} />
    {/if}
  </Tabs.List>
  {#each values as value (value)}
    <Tabs.Panel
      {value}
      data-testid={`panel-${value}`}
      bind:ref={refs[`panel-${value}`]}
      {...panel[value] ?? {}}
    >
      Panel {value}
    </Tabs.Panel>
  {/each}
{/snippet}

{#if variant === 'tabs'}
  <Tabs.Root data-testid="root" bind:ref={refs.root} {...root}>
    {@render content()}
  </Tabs.Root>
{:else if variant === 'direction'}
  <DirectionProvider direction="rtl">
    <Tabs.Root data-testid="root" {...root}>
      {@render content()}
    </Tabs.Root>
  </DirectionProvider>
{:else if variant === 'render'}
  <Tabs.Root data-testid="root" {...root}>
    {#snippet render(props: Record<string, any>, state: Record<string, any>)}
      <section {...props} data-seen={`${state.orientation}-${state.tabActivationDirection}`}>
        {@render content()}
      </section>
    {/snippet}
  </Tabs.Root>
{:else if variant === 'outside-root'}
  <Tabs.Tab value="a">A</Tabs.Tab>
{:else if variant === 'outside-list'}
  <Tabs.Root>
    <Tabs.Tab value="a">A</Tabs.Tab>
  </Tabs.Root>
{/if}
