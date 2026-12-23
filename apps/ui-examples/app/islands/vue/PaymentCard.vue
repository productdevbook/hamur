<script setup lang="ts">
import { Field } from '@hamur/ui-vue/field'
import { PaymentCard } from '@hamur/ui-vue/payment-card'
import { play } from './_play'
</script>

<template>
  <fieldset class="payment-card-group">
    <legend>Payment card</legend>
    <PaymentCard.Root class="payment-card" v-bind="play('Root')">
      <Field.Root class="field" validation-mode="onBlur">
        <Field.Label>Card number</Field.Label>
        <PaymentCard.Number class="input" v-bind="play('Number')" />
        <Field.Description class="muted payment-card-brand-line"
          ><PaymentCard.Brand
        /></Field.Description>
        <Field.Error class="error" match="patternMismatch"
          >Enter the whole card number.</Field.Error
        >
        <Field.Error class="error" match="customError" />
      </Field.Root>
      <div class="payment-card-row">
        <Field.Root class="field" validation-mode="onBlur">
          <Field.Label>Expiry date (MM/YY)</Field.Label>
          <PaymentCard.Expiry class="input" v-bind="play('Expiry')" />
          <Field.Description class="muted">As printed on the card.</Field.Description>
          <Field.Error class="error" match="patternMismatch"
            >Enter the month and the year.</Field.Error
          >
          <Field.Error class="error" match="customError" />
        </Field.Root>
        <Field.Root class="field" validation-mode="onBlur">
          <Field.Label>Security code</Field.Label>
          <PaymentCard.Cvc class="input" v-bind="play('Cvc')" />
          <Field.Description class="muted">3 or 4 digits.</Field.Description>
          <Field.Error class="error" match="patternMismatch">Enter the whole code.</Field.Error>
          <Field.Error class="error" match="customError" />
        </Field.Root>
      </div>
      <Field.Root class="field">
        <Field.Label>Name on card</Field.Label>
        <Field.Control class="input" autocomplete="cc-name" />
      </Field.Root>
    </PaymentCard.Root>
  </fieldset>
</template>
