<script lang="ts">
  import { Tour as TourPrimitive, type TourRootProps } from '@hamur/ui-svelte/tour'

  let restProps: TourRootProps = $props()
</script>

<TourPrimitive.Root {...restProps} />
