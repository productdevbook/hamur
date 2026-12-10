<script lang="ts">
  import { Switch } from '@hamur/ui/svelte/switch/index.js'
  import { Label } from '@hamur/ui/svelte/label/index.js'
</script>

<div class="flex items-center gap-2">
  <Switch id="airplane" defaultChecked />
  <Label for="airplane">Airplane mode</Label>
</div>
