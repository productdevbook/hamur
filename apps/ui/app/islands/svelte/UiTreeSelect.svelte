<script lang="ts">
  import {
    TreeSelect,
    TreeSelectEmpty,
    TreeSelectGroup,
    TreeSelectInput,
    TreeSelectItem,
    TreeSelectItemContent,
    TreeSelectItemText,
    TreeSelectItemToggle,
    TreeSelectPopup,
    TreeSelectPortal,
    TreeSelectPositioner,
    TreeSelectTree,
    TreeSelectTrigger,
    TreeSelectValue,
  } from '@hamur/ui/svelte/tree-select'

  const labels: Record<string, string> = {
    documents: 'Documents',
    work: 'Work',
    reports: 'Reports',
    slides: 'Slides',
    personal: 'Personal',
    pictures: 'Pictures',
    music: 'Music',
  }
  const children: Record<string, string[]> = {
    documents: ['work', 'personal'],
    work: ['reports', 'slides'],
  }
  const roots = ['documents', 'pictures', 'music']
</script>

{#snippet nodes(values: string[])}
  {#each values as value (value)}
    <TreeSelectItem {value}>
      <TreeSelectItemContent>
        <TreeSelectItemToggle keepMounted />
        <TreeSelectItemText>{labels[value]}</TreeSelectItemText>
      </TreeSelectItemContent>
      {#if children[value]}
        <TreeSelectGroup>
          {@render nodes(children[value])}
        </TreeSelectGroup>
      {/if}
    </TreeSelectItem>
  {/each}
{/snippet}

<!-- shadcn has no Tree Select; the content follows the headless Tree Select's demo. -->
<TreeSelect
  items={roots}
  getItemChildren={(value: string) => children[value]}
  itemToStringLabel={(value: string) => labels[value]}
  defaultValue="reports"
>
  <TreeSelectTrigger aria-label="Folder" class="w-56">
    <TreeSelectValue placeholder="Choose a folder" />
  </TreeSelectTrigger>
  <TreeSelectPortal>
    <TreeSelectPositioner>
      <TreeSelectPopup>
        <TreeSelectInput placeholder="Search folders" aria-label="Search folders" />
        <TreeSelectTree aria-label="Folders">
          {@render nodes(roots)}
        </TreeSelectTree>
        <TreeSelectEmpty>No folders found.</TreeSelectEmpty>
      </TreeSelectPopup>
    </TreeSelectPositioner>
  </TreeSelectPortal>
</TreeSelect>
