<script lang="ts">
  import { Combobox } from '@hamur/ui-svelte/combobox'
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
  } from '../../../svelte/phone-input'

  let {
    metadata,
    countries,
    countryNames,
    triggerLabel,
    searchLabel,
  }: {
    metadata: Record<string, { callingCode: string }>
    countries: string[]
    countryNames: Record<string, string>
    triggerLabel: string
    searchLabel: string
  } = $props()
</script>

<PhoneInput {metadata} {countries} defaultCountry="US" locale="en">
  <PhoneInputTrigger aria-label={triggerLabel}>
    <PhoneInputFlag />
    <PhoneInputCallingCode />
    <PhoneInputIcon />
  </PhoneInputTrigger>
  <PhoneInputInput class="mt-7" />
  <PhoneInputPortal>
    <PhoneInputPositioner>
      <PhoneInputPopup>
        <PhoneInputSearch aria-label={searchLabel} />
        <PhoneInputEmpty>No country found.</PhoneInputEmpty>
        <PhoneInputList>
          <Combobox.Collection>
            {#snippet children(region: string)}
              <PhoneInputItem value={region}>
                <PhoneInputFlag />
                <span>{countryNames[region]}</span>
                <PhoneInputCallingCode />
                <PhoneInputItemIndicator />
              </PhoneInputItem>
            {/snippet}
          </Combobox.Collection>
        </PhoneInputList>
      </PhoneInputPopup>
    </PhoneInputPositioner>
  </PhoneInputPortal>
</PhoneInput>
