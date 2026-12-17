<script setup lang="ts">
import metadata from '@hamur/phone-data'
import { Label } from '@hamur/ui/vue/label'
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
} from '@hamur/ui/vue/phone-input'

const countries = ['US', 'CA', 'GB', 'DE', 'FR', 'ES', 'IT', 'TR', 'JP', 'BR', 'IN', 'AU']

const names = new Intl.DisplayNames('en', { type: 'region' })
</script>

<template>
  <div class="grid w-full max-w-sm gap-2">
    <Label for="phone">Phone number</Label>
    <PhoneInput :metadata="metadata" :countries="countries" default-country="US" locale="en">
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
              <template #item="region">
                <PhoneInputItem :key="region" :value="region">
                  <PhoneInputFlag />
                  <span class="truncate">{{ names.of(region) }}</span>
                  <PhoneInputCallingCode class="ms-auto" />
                  <PhoneInputItemIndicator />
                </PhoneInputItem>
              </template>
            </PhoneInputList>
          </PhoneInputPopup>
        </PhoneInputPositioner>
      </PhoneInputPortal>
    </PhoneInput>
  </div>
</template>
