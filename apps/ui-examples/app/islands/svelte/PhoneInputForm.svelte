<script lang="ts">
  import { Combobox } from '@hamur/ui-svelte/combobox'
  import { Field } from '@hamur/ui-svelte/field'
  import { Form } from '@hamur/ui-svelte/form'
  import { PhoneInput } from '@hamur/ui-svelte/phone-input'
  import metadata from '@hamur/phone-data'
  import { play } from './_play'

  const countries = ['US', 'CA', 'GB', 'DE', 'FR', 'ES', 'IT', 'TR', 'JP', 'BR', 'IN', 'AU']
  const names = new Intl.DisplayNames('en', { type: 'region' })
  let submitted = $state('')
  function onFormSubmit(_values: unknown, details: { event: Event }) {
    const form = details.event.target as HTMLFormElement
    submitted = [...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&')
  }
</script>

<Form class="stack" {onFormSubmit}>
  <Field.Root name="phone" class="field">
    <Field.Label>Phone number</Field.Label>
    <PhoneInput.Root
      class="phone-input"
      required
      {metadata}
      {countries}
      defaultCountry="US"
      locale="en"
      {...play('Root')}
    >
      <PhoneInput.Trigger class="phone-input-trigger" aria-label="Country" {...play('Trigger')}>
        <PhoneInput.Flag {...play('Flag')} />
        <PhoneInput.CallingCode {...play('CallingCode')} />
        <PhoneInput.Icon class="phone-input-icon" {...play('Icon')} />
      </PhoneInput.Trigger>
      <PhoneInput.Input class="input phone-input-input" autocomplete="tel" {...play('Input')} />
      <PhoneInput.Portal {...play('Portal')}>
        <PhoneInput.Positioner class="phone-input-positioner" sideOffset={6} align="start" {...play('Positioner')}>
          <PhoneInput.Popup class="phone-input-popup" {...play('Popup')}>
            <PhoneInput.Search class="input phone-input-search" aria-label="Search countries" {...play('Search')} />
            <PhoneInput.Empty class="phone-input-empty" {...play('Empty')}>No country found</PhoneInput.Empty>
            <PhoneInput.List class="phone-input-list" {...play('List')}>
              <Combobox.Collection>
                {#snippet children(region: string)}
                  <PhoneInput.Item value={region} class="phone-input-item" {...play('Item')}>
                    <PhoneInput.Flag />
                    <span class="phone-input-name">{names.of(region)}</span>
                    <PhoneInput.CallingCode class="phone-input-code" />
                  </PhoneInput.Item>
                {/snippet}
              </Combobox.Collection>
            </PhoneInput.List>
          </PhoneInput.Popup>
        </PhoneInput.Positioner>
      </PhoneInput.Portal>
    </PhoneInput.Root>
    <Field.Description class="muted">We only call about your order.</Field.Description>
    <Field.Error class="error" match="valueMissing">Enter a phone number before you send.</Field.Error>
    <Field.Error class="error" match="patternMismatch">That number is too short or too long for the country.</Field.Error>
  </Field.Root>
  <button class="button" type="submit">Send</button>
  {#if submitted}
    <pre class="output">{submitted}</pre>
  {/if}
</Form>
