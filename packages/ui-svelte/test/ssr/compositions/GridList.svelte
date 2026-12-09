<script lang="ts">
  import { GridList } from '../../../src/grid-list'
</script>

<GridList.Root aria-label="Files" selectable defaultValue="notes">
  <GridList.Group>
    <GridList.GroupLabel>Documents</GridList.GroupLabel>
    <GridList.Item value="report">
      <GridList.ItemContent>
        <GridList.ItemIndicator>✓</GridList.ItemIndicator>
        <GridList.ItemText>Report.pdf</GridList.ItemText>
        <GridList.ItemDescription>2 MB, edited today</GridList.ItemDescription>
        <button type="button">Share</button>
      </GridList.ItemContent>
    </GridList.Item>
    <GridList.Item value="notes">
      <GridList.ItemContent>
        <GridList.ItemIndicator>✓</GridList.ItemIndicator>
        <GridList.ItemText>Notes.txt</GridList.ItemText>
      </GridList.ItemContent>
    </GridList.Item>
  </GridList.Group>
  <GridList.Item value="photo" disabled>
    <GridList.ItemContent>
      <GridList.ItemText>Photo.png</GridList.ItemText>
    </GridList.ItemContent>
  </GridList.Item>
</GridList.Root>
<GridList.Root aria-label="Empty" allowMove>
  <GridList.Empty>No files</GridList.Empty>
</GridList.Root>
<p>after</p>
