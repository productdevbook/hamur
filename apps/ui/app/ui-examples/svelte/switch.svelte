<script lang="ts">
  import { Switch } from '#lib/components/ui/switch/index.js'
  import { Label } from '#lib/components/ui/label/index.js'
</script>

<div class="flex items-center gap-2">
  <Switch id="airplane" defaultChecked />
  <Label for="airplane">Airplane mode</Label>
</div>
