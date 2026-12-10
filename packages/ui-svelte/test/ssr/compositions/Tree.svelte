<script lang="ts">
  import { Field } from '../../../src/field'
  import { Tree } from '../../../src/tree'
</script>

<Field.Root name="file">
  <Field.Label>Files</Field.Label>
  <Tree.Root defaultValue="intro" defaultExpanded={['docs']}>
    <Tree.Item value="docs">
      <Tree.ItemContent>
        <Tree.ItemToggle>▸</Tree.ItemToggle>
        <Tree.ItemText>Docs</Tree.ItemText>
      </Tree.ItemContent>
      <Tree.Group>
        <Tree.Item value="intro">
          <Tree.ItemContent>
            <Tree.ItemIndicator>✓</Tree.ItemIndicator>
            <Tree.ItemText>Intro.md</Tree.ItemText>
          </Tree.ItemContent>
        </Tree.Item>
      </Tree.Group>
    </Tree.Item>
    <Tree.Item value="readme" disabled>
      <Tree.ItemContent>
        <Tree.ItemText>Readme.md</Tree.ItemText>
      </Tree.ItemContent>
    </Tree.Item>
  </Tree.Root>
</Field.Root>
<Tree.Root aria-label="Empty" multiple cascade>
  <Tree.Empty>No files</Tree.Empty>
</Tree.Root>
<p>after</p>
