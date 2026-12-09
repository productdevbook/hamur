<script lang="ts">
  import {
    Cascader,
    CascaderColumn,
    CascaderColumns,
    CascaderItem,
    CascaderItemIcon,
    CascaderItemIndicator,
    CascaderItemText,
    CascaderLabel,
  } from '../../../svelte/cascader'

  const CHILDREN: Record<string, string[]> = {
    asia: ['japan', 'korea'],
    japan: ['tokyo', 'osaka'],
    korea: ['seoul'],
    europe: ['france'],
    france: ['paris'],
  }
  const data = {
    items: ['asia', 'europe'],
    getItemChildren: (value: string) => CHILDREN[value],
    itemToStringLabel: (value: string) => value[0].toUpperCase() + value.slice(1),
  }
</script>

<Cascader {...data} defaultValue="tokyo">
  <CascaderLabel class="mt-7">Location</CascaderLabel>
  <CascaderColumns>
    {#snippet children(columns)}
      {#each columns as column (String(column.parent))}
        <CascaderColumn {column}>
          {#snippet children(items)}
            {#each items as item (item)}
              <CascaderItem value={item} data-value={item}>
                <CascaderItemText />
                <CascaderItemIndicator />
                <CascaderItemIcon />
              </CascaderItem>
            {/each}
          {/snippet}
        </CascaderColumn>
      {/each}
    {/snippet}
  </CascaderColumns>
</Cascader>
