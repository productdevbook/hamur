<script lang="ts">
  import { Field } from '../../../src/field'
  import { PaymentCard } from '../../../src/payment-card'
</script>

<PaymentCard.Root>
  <Field.Root name="number">
    <Field.Label>Card number</Field.Label>
    <PaymentCard.Number defaultValue="4111111111111111" />
    <Field.Description>
      <PaymentCard.Brand />
    </Field.Description>
  </Field.Root>
  <PaymentCard.Expiry aria-label="Expiry date (MM/YY)" defaultValue="1229" />
  <PaymentCard.Cvc aria-label="Security code" />
</PaymentCard.Root>
