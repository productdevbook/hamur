<script lang="ts">
  import { Checkbox } from '@hamur/ui/svelte/checkbox/index.js'
  import { Label } from '@hamur/ui/svelte/label/index.js'
</script>

<div class="flex items-center gap-2">
  <Checkbox id="label-demo-terms" />
  <Label for="label-demo-terms">Accept terms and conditions</Label>
</div>
