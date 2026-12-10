import { Component } from '@angular/core'
import { Combobox } from '@hamur/ui-angular/combobox'

interface Country {
  code: string
  value: string
  continent: string
  label: string
}

@Component({
  selector: 'combobox-input-inside-popup-example',
  imports: [Combobox],
  template: `
    <div class="field">
      <ng-container hamurComboboxRoot [items]="countries">
        <div hamurComboboxLabel class="select-label">Country</div>
        <button hamurComboboxTrigger class="select">
          <span hamurComboboxValue placeholder="Select country"></span>
          <span hamurComboboxIcon class="select-icon"></span>
        </button>
        <ng-template hamurComboboxPortal>
          <div hamurComboboxPositioner class="select-positioner" align="start" [sideOffset]="6">
            <div hamurComboboxPopup class="select-popup" aria-label="Select country">
              <input
                hamurComboboxInput
                class="input combobox-search"
                placeholder="e.g. United Kingdom"
              />
              <div hamurComboboxEmpty class="combobox-empty">No countries found.</div>
              <div hamurComboboxList class="select-list">
                <ng-template hamurComboboxCollection let-country>
                  <div hamurComboboxItem [value]="country" class="select-item">
                    <span hamurComboboxItemIndicator class="select-item-indicator">✓</span>
                    <span class="select-item-text">{{ country.label }}</span>
                  </div>
                </ng-template>
              </div>
            </div>
          </div>
        </ng-template>
      </ng-container>
    </div>
  `,
})
export default class Example {
  // A shorter list than upstream's demo, which has every country.
  countries: Country[] = [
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
}
