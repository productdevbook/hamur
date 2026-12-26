<script lang="ts">
  import { PaymentCard as PaymentCardPrimitive } from '@hamur/ui-svelte/payment-card'
  import type { PaymentCardExpiryProps } from '@hamur/ui-svelte/payment-card'
  import { paymentCardExpiryClassName } from '../../styles/payment-card.ts'
  import { cn } from '../../styles/utils.ts'
  import type { ClassValue } from 'svelte/elements'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps,
  }: PaymentCardExpiryProps & {
    ref?: HTMLInputElement | null
    class?: ClassValue
  } = $props()
</script>

<PaymentCardPrimitive.Expiry
  bind:ref
  data-slot="payment-card-expiry"
  class={cn(paymentCardExpiryClassName, className)}
  {...restProps}
/>
