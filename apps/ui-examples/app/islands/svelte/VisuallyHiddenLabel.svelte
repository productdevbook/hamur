<script lang="ts">
  import { VisuallyHidden } from '@hamur/ui-svelte/visually-hidden'
  import { play } from './_play'
</script>

<div class="stack vh-frame">
  <label>
    <VisuallyHidden {...play('VisuallyHidden')}>Search invoices</VisuallyHidden>
    <input class="input" type="search" placeholder="Search invoices" />
  </label>
</div>
