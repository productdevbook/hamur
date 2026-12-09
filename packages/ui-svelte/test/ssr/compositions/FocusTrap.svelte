<script lang="ts">
  import { FocusTrap } from '../../../src/focus-trap'
</script>

<button type="button">Before</button>
<FocusTrap modal={false} aria-label="Edit name">
  <input aria-label="Name" />
  <button type="button">Save</button>
</FocusTrap>
<FocusTrap defaultActive={false}>
  <button type="button">Close</button>
</FocusTrap>
<p>after</p>
