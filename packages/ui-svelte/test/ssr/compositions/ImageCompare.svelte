<script lang="ts">
  import { ImageCompare } from '../../../src/image-compare'
</script>

<ImageCompare.Root>
  <ImageCompare.Before>Before</ImageCompare.Before>
  <ImageCompare.After>After</ImageCompare.After>
  <ImageCompare.Divider />
  <ImageCompare.Handle aria-label="Comparison" />
</ImageCompare.Root>
<ImageCompare.Root defaultValue={25} orientation="vertical" step={0.5}>
  <ImageCompare.Before>Before</ImageCompare.Before>
  <ImageCompare.After>After</ImageCompare.After>
  <ImageCompare.Handle aria-label="Comparison" />
</ImageCompare.Root>
<p>after</p>
