<script lang="ts">
  import { Slider } from '@hamur/ui/svelte/slider/index.js'
</script>

<div class="w-60">
  <Slider defaultValue={[75]} max={100} step={1} aria-label="Volume" />
</div>
