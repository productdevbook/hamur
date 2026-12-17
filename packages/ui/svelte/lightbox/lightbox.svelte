<script lang="ts">
  import { Lightbox as LightboxPrimitive, type LightboxRootProps } from '@hamur/ui-svelte/lightbox'

  let restProps: LightboxRootProps = $props()
</script>

<LightboxPrimitive.Root {...restProps} />
