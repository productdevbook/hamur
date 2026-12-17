<script lang="ts">
  import metadata from '@hamur/phone-data'
  import { Combobox } from '@hamur/ui-svelte/combobox'
  import { Label } from '@hamur/ui/svelte/label/index.js'
  import {
    PhoneInput,
    PhoneInputCallingCode,
    PhoneInputEmpty,
    PhoneInputFlag,
    PhoneInputIcon,
    PhoneInputInput,
    PhoneInputItem,
    PhoneInputItemIndicator,
    PhoneInputList,
    PhoneInputPopup,
    PhoneInputPortal,
    PhoneInputPositioner,
    PhoneInputSearch,
    PhoneInputTrigger,
  } from '@hamur/ui/svelte/phone-input/index.js'

  const countries = ['US', 'CA', 'GB', 'DE', 'FR', 'ES', 'IT', 'TR', 'JP', 'BR', 'IN', 'AU']

  const names = new Intl.DisplayNames('en', { type: 'region' })
</script>

<div class="grid w-full max-w-sm gap-2">
  <Label for="phone">Phone number</Label>
  <PhoneInput {metadata} {countries} defaultCountry="US" locale="en">
    <PhoneInputTrigger aria-label="Country">
      <PhoneInputFlag />
      <PhoneInputCallingCode />
      <PhoneInputIcon />
    </PhoneInputTrigger>
    <PhoneInputInput id="phone" name="phone" />
    <PhoneInputPortal>
      <PhoneInputPositioner align="start">
        <PhoneInputPopup>
          <PhoneInputSearch aria-label="Search countries" placeholder="Search countries" />
          <PhoneInputEmpty>No country found.</PhoneInputEmpty>
          <PhoneInputList>
            <Combobox.Collection>
              {#snippet children(region: string)}
                <PhoneInputItem value={region}>
                  <PhoneInputFlag />
                  <span class="truncate">{names.of(region)}</span>
                  <PhoneInputCallingCode class="ms-auto" />
                  <PhoneInputItemIndicator />
                </PhoneInputItem>
              {/snippet}
            </Combobox.Collection>
          </PhoneInputList>
        </PhoneInputPopup>
      </PhoneInputPositioner>
    </PhoneInputPortal>
  </PhoneInput>
</div>
