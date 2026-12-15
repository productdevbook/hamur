<script lang="ts">
  import { Combobox } from '../../../src/combobox'
  import { Field } from '../../../src/field'
  import { PhoneInput } from '../../../src/phone-input'
  import { metadata } from '../../../../ui-core/test/phone-input-fixture'
</script>

<Field.Root name="phone">
  <Field.Label>Phone</Field.Label>
  <PhoneInput.Root {metadata} locale="en" defaultValue="+905321234567">
    <PhoneInput.Trigger aria-label="Country">
      <PhoneInput.Flag />
      <PhoneInput.CallingCode />
      <PhoneInput.Icon />
    </PhoneInput.Trigger>
    <PhoneInput.Input />
    <PhoneInput.Portal>
      <PhoneInput.Positioner>
        <PhoneInput.Popup>
          <PhoneInput.Search aria-label="Search countries" />
          <PhoneInput.Empty>No country found</PhoneInput.Empty>
          <PhoneInput.List>
            <Combobox.Collection>
              {#snippet children(region: string)}
                <PhoneInput.Item value={region}>
                  <PhoneInput.Flag />
                  {region}
                  <PhoneInput.CallingCode />
                </PhoneInput.Item>
              {/snippet}
            </Combobox.Collection>
          </PhoneInput.List>
        </PhoneInput.Popup>
      </PhoneInput.Positioner>
    </PhoneInput.Portal>
  </PhoneInput.Root>
</Field.Root>
<PhoneInput.Root {metadata} locale="en" defaultCountry="TR" name="tel" countryName="country">
  <PhoneInput.Trigger aria-label="Country">
    <PhoneInput.Value placeholder="Country" />
  </PhoneInput.Trigger>
  <PhoneInput.CallingCode />
  <PhoneInput.Input aria-label="Phone" />
</PhoneInput.Root>
<p>after</p>
