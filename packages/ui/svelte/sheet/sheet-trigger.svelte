<script lang="ts">
  import { Dialog as SheetPrimitive, type DialogTriggerProps } from '@hamur/ui-svelte/dialog'

  let { ref = $bindable(null), ...restProps }: DialogTriggerProps = $props()
</script>

<SheetPrimitive.Trigger bind:ref data-slot="sheet-trigger" {...restProps} />
