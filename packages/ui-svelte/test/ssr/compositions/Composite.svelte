<script lang="ts">
  import { Composite } from '../../../src/composite'
</script>

<Composite.Root role="toolbar" aria-label="Formatting" orientation="horizontal">
  <Composite.Item tabindex={0}>Bold</Composite.Item>
  <Composite.Item>Italic</Composite.Item>
  <Composite.Item disabled>Underline</Composite.Item>
  <Composite.Item disabled focusableWhenDisabled={false}>Strike</Composite.Item>
</Composite.Root>
<Composite.Root role="grid" cols={2} defaultHighlightedIndex={1}>
  <Composite.Item role="gridcell">1</Composite.Item>
  <Composite.Item role="gridcell">2</Composite.Item>
  <Composite.Item role="gridcell">3</Composite.Item>
</Composite.Root>
<p>after</p>
