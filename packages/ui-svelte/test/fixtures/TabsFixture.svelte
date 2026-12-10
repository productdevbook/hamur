<script lang="ts">
  import { CSPProvider } from '../../src/csp-provider'
  import { Tabs } from '../../src/tabs'

  let {
    values = ['one', 'two', 'three'],
    disabledValue,
    keepMounted = false,
    activateOnFocus = false,
    indicator = false,
    renderBeforeHydration = false,
    nonce,
    ...props
  }: {
    values?: string[]
    disabledValue?: string
    keepMounted?: boolean
    activateOnFocus?: boolean
    indicator?: boolean
    renderBeforeHydration?: boolean
    nonce?: string
    [key: string]: unknown
  } = $props()
</script>

{#snippet tabs()}
  <button type="button" data-testid="before">Before</button>
  <Tabs.Root data-testid="root" {...props}>
    <Tabs.List data-testid="list" {activateOnFocus}>
      {#each values as value (value)}
        <Tabs.Tab {value} disabled={value === disabledValue} data-testid={`tab-${value}`}>
          {value}
        </Tabs.Tab>
      {/each}
      {#if indicator}
        <Tabs.Indicator data-testid="indicator" {renderBeforeHydration} />
      {/if}
    </Tabs.List>
    {#each values as value (value)}
      <Tabs.Panel {value} {keepMounted} data-testid={`panel-${value}`}>
        Panel {value}
      </Tabs.Panel>
    {/each}
  </Tabs.Root>
  <button type="button" data-testid="after">After</button>
{/snippet}

{#if nonce}
  <CSPProvider {nonce}>
    {@render tabs()}
  </CSPProvider>
{:else}
  {@render tabs()}
{/if}
