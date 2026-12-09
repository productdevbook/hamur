<script lang="ts">
  import { Button } from '#lib/components/ui/button/index.js'
  import { Checkbox } from '#lib/components/ui/checkbox/index.js'
  import {
    Field,
    FieldDescription,
    FieldGroup,
    FieldLabel,
    FieldLegend,
    FieldSeparator,
    FieldSet,
  } from '#lib/components/ui/field/index.js'
  import { Input } from '#lib/components/ui/input/index.js'
  import {
    Select,
    SelectContent,
    SelectGroup,
    SelectItem,
    SelectTrigger,
    SelectValue,
  } from '#lib/components/ui/select/index.js'
  import { Textarea } from '#lib/components/ui/textarea/index.js'

  const months = Array.from({ length: 12 }, (_, i) => {
    const value = String(i + 1).padStart(2, '0')
    return { label: value, value }
  })
  const years = ['2024', '2025', '2026', '2027', '2028', '2029'].map((value) => ({
    label: value,
    value,
  }))
</script>

<div class="w-md max-w-full">
  <form onsubmit={(event) => event.preventDefault()}>
    <FieldGroup>
      <FieldSet>
        <FieldLegend>Payment Method</FieldLegend>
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
              <Select items={months}>
                <SelectTrigger>
                  <SelectValue placeholder="MM" />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {#each months as month (month.value)}
                      <SelectItem value={month.value}>{month.label}</SelectItem>
                    {/each}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </Field>
            <Field>
              <FieldLabel>Year</FieldLabel>
              <Select items={years}>
                <SelectTrigger>
                  <SelectValue placeholder="YYYY" />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {#each years as year (year.value)}
                      <SelectItem value={year.value}>{year.label}</SelectItem>
                    {/each}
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
        <FieldGroup>
          <Field orientation="horizontal">
            <Checkbox defaultChecked />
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
