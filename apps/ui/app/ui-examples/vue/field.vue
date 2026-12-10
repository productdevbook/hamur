<script setup lang="ts">
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSeparator,
  FieldSet,
} from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'

const months = Array.from({ length: 12 }, (_, i) => {
  const value = String(i + 1).padStart(2, '0')
  return { label: value, value }
})
const years = ['2024', '2025', '2026', '2027', '2028', '2029'].map((value) => ({
  label: value,
  value,
}))
</script>

<!-- Each FieldSet's description sits in a Field of its own: in Vue, Base UI's Field.Description
throws outside a Field, where React's renders. -->
<template>
  <div class="w-full max-w-md">
    <form @submit.prevent>
      <FieldGroup>
        <FieldSet>
          <FieldLegend>Payment Method</FieldLegend>
          <Field>
            <FieldDescription>All transactions are secure and encrypted</FieldDescription>
          </Field>
          <FieldGroup>
            <Field>
              <FieldLabel>Name on Card</FieldLabel>
              <Input placeholder="Evil Rabbit" required />
            </Field>
            <Field>
              <FieldLabel>Card Number</FieldLabel>
              <Input placeholder="1234 5678 9012 3456" required />
              <FieldDescription>Enter your 16-digit card number</FieldDescription>
            </Field>
            <div class="grid grid-cols-3 gap-4">
              <Field>
                <FieldLabel>Month</FieldLabel>
                <Select :items="months">
                  <SelectTrigger>
                    <SelectValue placeholder="MM" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      <SelectItem v-for="month in months" :key="month.value" :value="month.value">
                        {{ month.label }}
                      </SelectItem>
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </Field>
              <Field>
                <FieldLabel>Year</FieldLabel>
                <Select :items="years">
                  <SelectTrigger>
                    <SelectValue placeholder="YYYY" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      <SelectItem v-for="year in years" :key="year.value" :value="year.value">
                        {{ year.label }}
                      </SelectItem>
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </Field>
              <Field>
                <FieldLabel>CVV</FieldLabel>
                <Input placeholder="123" required />
              </Field>
            </div>
          </FieldGroup>
        </FieldSet>
        <FieldSeparator />
        <FieldSet>
          <FieldLegend>Billing Address</FieldLegend>
          <Field>
            <FieldDescription>
              The billing address associated with your payment method
            </FieldDescription>
          </Field>
          <FieldGroup>
            <Field orientation="horizontal">
              <Checkbox :default-checked="true" />
              <FieldLabel class="font-normal">Same as shipping address</FieldLabel>
            </Field>
          </FieldGroup>
        </FieldSet>
        <FieldSet>
          <FieldGroup>
            <Field>
              <FieldLabel for="field-demo-comments">Comments</FieldLabel>
              <Textarea
                id="field-demo-comments"
                placeholder="Add any additional comments"
                class="resize-none"
              />
            </Field>
          </FieldGroup>
        </FieldSet>
        <Field orientation="horizontal">
          <Button type="submit">Submit</Button>
          <Button variant="outline" type="button">Cancel</Button>
        </Field>
      </FieldGroup>
    </form>
  </div>
</template>
