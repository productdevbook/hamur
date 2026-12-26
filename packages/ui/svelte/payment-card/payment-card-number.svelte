<script lang="ts">
  import { PaymentCard as PaymentCardPrimitive } from '@hamur/ui-svelte/payment-card'
  import type { PaymentCardNumberProps } from '@hamur/ui-svelte/payment-card'
  import { paymentCardNumberClassName } from '../../styles/payment-card.ts'
  import { cn } from '../../styles/utils.ts'
  import type { ClassValue } from 'svelte/elements'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps,
  }: PaymentCardNumberProps & {
    ref?: HTMLInputElement | null
    class?: ClassValue
  } = $props()
</script>

<PaymentCardPrimitive.Number
  bind:ref
  data-slot="payment-card-number"
  class={cn(paymentCardNumberClassName, className)}
  {...restProps}
/>
