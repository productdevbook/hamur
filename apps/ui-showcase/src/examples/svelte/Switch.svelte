<script lang="ts">
  import { Switch } from '@hamur/ui-svelte/switch'
  import { play } from '../play'
</script>

<label class="row">
  <Switch.Root class="switch" defaultChecked {...play('Root')}>
    <Switch.Thumb class="thumb" {...play('Thumb')} />
  </Switch.Root>
  Airplane mode
</label>
