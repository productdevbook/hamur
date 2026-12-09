<script lang="ts">
  import type { Snippet } from 'svelte'
  import { getVirtualizerHeaderProps } from '@hamur/ui-dom'
  import type { VirtualizerRow } from '@hamur/ui-dom'
  import {
    getVirtualizerPartLayout,
    getVirtualizerPartLayoutStyles,
    getVirtualizerPartView,
  } from '@hamur/ui-dom/virtualizer'
  import { useBaseUiId } from '../internals/internals.svelte'
  import { useView } from '../internals/primitive-form.svelte'
  import { useInstance } from '../internals/primitive.svelte'
  import { toSvelteItemProps } from './context.svelte'
  import type { VirtualizerGroup, VirtualizerGroupHeaderProps } from './types'
  import VirtualizerItem from './VirtualizerItem.svelte'
  import VirtualizerPart from './VirtualizerPart.svelte'

  let {
    children: template,
    groupHeader,
    trailing,
  }: {
    children?: Snippet<[any, number, any]> | undefined
    groupHeader?:
      | Snippet<[VirtualizerGroup<any>, number, VirtualizerGroupHeaderProps]>
      | undefined
    trailing?: Snippet | undefined
  } = $props()

  const instance = useInstance('virtualizer')!
  const id = useBaseUiId()
  const view = useView(instance, (state) => getVirtualizerPartView(state.state, state.options))
  const layout = useView(instance, (state) => getVirtualizerPartLayout(state.options))
  const styles = useView(instance, (state) =>
    getVirtualizerPartLayoutStyles(state.state, state.options),
  )
  const table = $derived(layout.value === 'table')
  const controller = $derived(view.value.controller)
  const snapshot = $derived(view.value.snapshot)
  const collection = $derived(view.value.collection)
  const groups = $derived(view.value.groups)
  const count = $derived(collection.length)

  function headerProps(group: number, hidden: boolean, headerKey: string | null) {
    return toSvelteItemProps(
      getVirtualizerHeaderProps({
        id: `${id.value}-group-${group}`,
        hidden,
        ref:
          snapshot.enabled && !hidden && headerKey ? controller.measureRef(headerKey) : undefined,
      }),
    ) as VirtualizerGroupHeaderProps
  }
</script>

{#snippet itemOf(index: number, row: VirtualizerRow)}
  <VirtualizerItem
    template={template as Snippet<[any, number, Record<string | symbol, any>]>}
    item={collection[index]}
    channel={controller.getItemChannel(index, row.retained)}
  />
{/snippet}

{#snippet rowOf(row: VirtualizerRow)}
  {#if !row.items.some((index) => index >= count)}
    {#if table}
      {@render itemOf(row.items[0], row)}
    {:else}
      <VirtualizerPart slot="row" slotProps={{ key: row.key, row, measured: snapshot.enabled }}>
        {#each row.items as index (index)}
          {@render itemOf(index, row)}
        {/each}
      </VirtualizerPart>
    {/if}
  {/if}
{/snippet}

{#snippet sections()}
  {#each snapshot.sections as section (section.key)}
    {#if section.group === -1 || !groups}
      {#each section.rows as row (row.key)}
        {@render rowOf(row)}
      {/each}
    {:else}
      <VirtualizerPart
        slot="group"
        slotProps={{
          key: section.key,
          labelledBy: groupHeader ? `${id.value}-group-${section.group}` : undefined,
        }}
      >
        {#if groupHeader}
          {@render groupHeader(
            groups[section.group],
            section.group,
            headerProps(section.group, section.header === 'hidden', section.headerKey),
          )}
        {/if}
        {#each section.rows as row (row.key)}
          {@render rowOf(row)}
        {/each}
      </VirtualizerPart>
    {/if}
  {/each}
{/snippet}

{#snippet trailingContent()}
  {#if trailing && snapshot.showTrailing}
    {#if table}
      {@render trailing()}
    {:else}
      <VirtualizerPart slot="trailing" slotProps={{ measured: snapshot.enabled }}>
        {@render trailing()}
      </VirtualizerPart>
    {/if}
  {/if}
{/snippet}

{#if table}
  {@render sections()}{@render trailingContent()}
{:else}
  {#if styles.value.spacer}
    <VirtualizerPart slot="spacer" />
  {/if}
  {#if styles.value.window}
    <VirtualizerPart slot="window">
      {@render sections()}{@render trailingContent()}
    </VirtualizerPart>
  {:else}
    {@render sections()}{@render trailingContent()}
  {/if}
{/if}
