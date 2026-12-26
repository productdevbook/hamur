<script lang="ts">
  import { PaymentCard as PaymentCardPrimitive } from '@hamur/ui-svelte/payment-card'
  import type { PaymentCardBrandProps } from '@hamur/ui-svelte/payment-card'
  import { paymentCardBrandClassName } from '../../styles/payment-card.ts'
  import { cn } from '../../styles/utils.ts'
  import type { ClassValue } from 'svelte/elements'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps,
  }: PaymentCardBrandProps & {
    class?: ClassValue
  } = $props()
</script>

<PaymentCardPrimitive.Brand
  bind:ref
  data-slot="payment-card-brand"
  class={cn(paymentCardBrandClassName, className)}
  {...restProps}
/>
