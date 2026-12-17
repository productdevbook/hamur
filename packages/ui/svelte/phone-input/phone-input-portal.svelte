<script lang="ts">
  import { PhoneInput as PhoneInputPrimitive } from '@hamur/ui-svelte/phone-input'
  import type { ComboboxPortalProps } from '@hamur/ui-svelte/combobox'

  let { ref = $bindable(null), ...restProps }: ComboboxPortalProps = $props()
</script>

<PhoneInputPrimitive.Portal bind:ref data-slot="phone-input-portal" {...restProps} />
