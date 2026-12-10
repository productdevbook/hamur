<script setup lang="ts">
import { Combobox } from '@hamur/ui-vue/combobox'
import { play } from './_play'

interface Country {
  code: string
  value: string
  continent: string
  label: string
}

// A shorter list than upstream's demo, which has every country.
const countries: Country[] = [
  { code: 'ar', value: 'argentina', label: 'Argentina', continent: 'South America' },
  { code: 'au', value: 'australia', label: 'Australia', continent: 'Oceania' },
  { code: 'at', value: 'austria', label: 'Austria', continent: 'Europe' },
  { code: 'be', value: 'belgium', label: 'Belgium', continent: 'Europe' },
  { code: 'br', value: 'brazil', label: 'Brazil', continent: 'South America' },
  { code: 'ca', value: 'canada', label: 'Canada', continent: 'North America' },
  { code: 'cl', value: 'chile', label: 'Chile', continent: 'South America' },
  { code: 'cn', value: 'china', label: 'China', continent: 'Asia' },
  { code: 'dk', value: 'denmark', label: 'Denmark', continent: 'Europe' },
  { code: 'eg', value: 'egypt', label: 'Egypt', continent: 'Africa' },
  { code: 'fi', value: 'finland', label: 'Finland', continent: 'Europe' },
  { code: 'fr', value: 'france', label: 'France', continent: 'Europe' },
  { code: 'de', value: 'germany', label: 'Germany', continent: 'Europe' },
  { code: 'gr', value: 'greece', label: 'Greece', continent: 'Europe' },
  { code: 'in', value: 'india', label: 'India', continent: 'Asia' },
  { code: 'id', value: 'indonesia', label: 'Indonesia', continent: 'Asia' },
  { code: 'ie', value: 'ireland', label: 'Ireland', continent: 'Europe' },
  { code: 'it', value: 'italy', label: 'Italy', continent: 'Europe' },
  { code: 'jp', value: 'japan', label: 'Japan', continent: 'Asia' },
  { code: 'ke', value: 'kenya', label: 'Kenya', continent: 'Africa' },
  { code: 'mx', value: 'mexico', label: 'Mexico', continent: 'North America' },
  { code: 'nl', value: 'netherlands', label: 'Netherlands', continent: 'Europe' },
  { code: 'nz', value: 'new-zealand', label: 'New Zealand', continent: 'Oceania' },
  { code: 'ng', value: 'nigeria', label: 'Nigeria', continent: 'Africa' },
  { code: 'no', value: 'norway', label: 'Norway', continent: 'Europe' },
  { code: 'pe', value: 'peru', label: 'Peru', continent: 'South America' },
  { code: 'pl', value: 'poland', label: 'Poland', continent: 'Europe' },
  { code: 'pt', value: 'portugal', label: 'Portugal', continent: 'Europe' },
  { code: 'kr', value: 'south-korea', label: 'South Korea', continent: 'Asia' },
  { code: 'es', value: 'spain', label: 'Spain', continent: 'Europe' },
  { code: 'se', value: 'sweden', label: 'Sweden', continent: 'Europe' },
  { code: 'ch', value: 'switzerland', label: 'Switzerland', continent: 'Europe' },
  { code: 'tr', value: 'turkey', label: 'Turkey', continent: 'Asia' },
  { code: 'ua', value: 'ukraine', label: 'Ukraine', continent: 'Europe' },
  { code: 'gb', value: 'united-kingdom', label: 'United Kingdom', continent: 'Europe' },
  { code: 'us', value: 'united-states', label: 'United States', continent: 'North America' },
]
</script>

<template>
  <div class="field">
    <Combobox.Root :items="countries" v-bind="play('Root')">
      <Combobox.Label class="select-label" v-bind="play('Label')">Country</Combobox.Label>
      <Combobox.Trigger class="select" v-bind="play('Trigger')">
        <Combobox.Value placeholder="Select country" v-bind="play('Value')" />
        <Combobox.Icon class="select-icon" v-bind="play('Icon')" />
      </Combobox.Trigger>
      <Combobox.Portal v-bind="play('Portal')">
        <Combobox.Positioner
          class="select-positioner"
          align="start"
          :side-offset="6"
          v-bind="play('Positioner')"
        >
          <Combobox.Popup class="select-popup" aria-label="Select country" v-bind="play('Popup')">
            <Combobox.Input
              class="input combobox-search"
              placeholder="e.g. United Kingdom"
              v-bind="play('Input')"
            />
            <Combobox.Empty class="combobox-empty" v-bind="play('Empty')"
              >No countries found.</Combobox.Empty
            >
            <Combobox.List class="select-list" v-bind="play('List')">
              <Combobox.Collection v-slot="country: Country" v-bind="play('Collection')">
                <Combobox.Item
                  :key="country.code"
                  :value="country"
                  class="select-item"
                  v-bind="play('Item')"
                >
                  <Combobox.ItemIndicator
                    class="select-item-indicator"
                    v-bind="play('ItemIndicator')"
                    >✓</Combobox.ItemIndicator
                  >
                  <span class="select-item-text">{{ country.label }}</span>
                </Combobox.Item>
              </Combobox.Collection>
            </Combobox.List>
          </Combobox.Popup>
        </Combobox.Positioner>
      </Combobox.Portal>
    </Combobox.Root>
  </div>
</template>
