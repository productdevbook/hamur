<script lang="ts">
  import { Tour as TourPrimitive, type TourTriggerProps } from '@hamur/ui-svelte/tour'

  let { ref = $bindable(null), ...restProps }: TourTriggerProps = $props()
</script>

<TourPrimitive.Trigger bind:ref data-slot="tour-trigger" {...restProps} />
