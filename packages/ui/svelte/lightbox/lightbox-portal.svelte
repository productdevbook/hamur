<script lang="ts">
  import { Lightbox as LightboxPrimitive, type LightboxPortalProps } from '@hamur/ui-svelte/lightbox'

  let { ref = $bindable(null), ...restProps }: LightboxPortalProps = $props()
</script>

<LightboxPrimitive.Portal bind:ref data-slot="lightbox-portal" {...restProps} />
