<script lang="ts">
  import { Tour as TourPrimitive, type TourPortalProps } from '@hamur/ui-svelte/tour'

  let { ref = $bindable(null), ...restProps }: TourPortalProps = $props()
</script>

<TourPrimitive.Portal bind:ref data-slot="tour-portal" {...restProps} />
