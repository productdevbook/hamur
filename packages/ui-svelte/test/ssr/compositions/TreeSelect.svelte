<script lang="ts">
  import { TreeSelect } from '../../../src/tree-select'

  const names: Record<string, string> = { docs: 'Docs', intro: 'Intro.md', readme: 'Readme.md' }
  const children: Record<string, string[]> = { docs: ['intro'] }
</script>

<TreeSelect.Root
  name="file"
  defaultValue="intro"
  items={['docs', 'readme']}
  getItemChildren={(value: string) => children[value]}
  itemToStringLabel={(value: string) => names[value]}
>
  <TreeSelect.Trigger aria-label="File">
    <TreeSelect.Value placeholder="Pick a file" />
    <TreeSelect.Icon />
  </TreeSelect.Trigger>
  <TreeSelect.Clear />
  <TreeSelect.Portal>
    <TreeSelect.Positioner>
      <TreeSelect.Popup>
        <TreeSelect.Input aria-label="Filter" />
        <TreeSelect.Tree aria-label="Files">
          <TreeSelect.Item value="docs">
            <TreeSelect.ItemContent>
              <TreeSelect.ItemToggle />
              <TreeSelect.ItemText>Docs</TreeSelect.ItemText>
            </TreeSelect.ItemContent>
            <TreeSelect.Group>
              <TreeSelect.Item value="intro">
                <TreeSelect.ItemContent>
                  <TreeSelect.ItemText>Intro.md</TreeSelect.ItemText>
                </TreeSelect.ItemContent>
              </TreeSelect.Item>
            </TreeSelect.Group>
          </TreeSelect.Item>
        </TreeSelect.Tree>
        <TreeSelect.Empty>No files</TreeSelect.Empty>
      </TreeSelect.Popup>
    </TreeSelect.Positioner>
  </TreeSelect.Portal>
</TreeSelect.Root>
<p>after</p>
