<script lang="ts">
  import {
    TreeSelect,
    TreeSelectClear,
    TreeSelectGroup,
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
  } from '../../../svelte/tree-select'
</script>

<TreeSelect defaultOpen defaultExpanded={['src']} defaultValue="app">
  <TreeSelectTrigger aria-label="File">
    <TreeSelectValue placeholder="Pick a file" />
  </TreeSelectTrigger>
  <TreeSelectClear />
  <TreeSelectPortal>
    <TreeSelectPositioner>
      <TreeSelectPopup>
        <TreeSelectTree aria-label="Files">
          <TreeSelectItem value="src">
            <TreeSelectItemContent>
              <TreeSelectItemToggle />
              <TreeSelectItemText>src</TreeSelectItemText>
            </TreeSelectItemContent>
            <TreeSelectGroup>
              <TreeSelectItem value="app">
                <TreeSelectItemContent>
                  <TreeSelectItemText>app.ts</TreeSelectItemText>
                </TreeSelectItemContent>
              </TreeSelectItem>
            </TreeSelectGroup>
          </TreeSelectItem>
        </TreeSelectTree>
      </TreeSelectPopup>
    </TreeSelectPositioner>
  </TreeSelectPortal>
</TreeSelect>
