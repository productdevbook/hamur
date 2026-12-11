import { createSignal, For } from 'solid-js'
import { Field } from '@hamur/ui-solid/field'
import { SearchField } from '@hamur/ui-solid/search-field'
import { play } from './_play'

const countries = ['Argentina', 'Brazil', 'Canada', 'Denmark', 'Egypt', 'France', 'Japan', 'Kenya']

export default function SearchFieldFilterExample() {
  const [query, setQuery] = createSignal('')
  const matches = () =>
    countries.filter((country) => country.toLowerCase().includes(query().trim().toLowerCase()))
  return (
    <div class="stack">
      <Field.Root class="field">
        <Field.Label>Filter countries</Field.Label>
        <SearchField.Root
          class="search-field"
          value={query()}
          {...play('Root', { onValueChange: (next: string) => setQuery(next) })}
        >
          <SearchField.Icon class="search-field-icon" {...play('Icon')}>
            <svg class="search-field-svg" viewBox="0 0 16 16">
              <circle cx="7" cy="7" r="4.5" />
              <path d="m10.5 10.5 3 3" />
            </svg>
          </SearchField.Icon>
          <SearchField.Input
            class="input search-field-input"
            placeholder="Type a name"
            {...play('Input')}
          />
          <SearchField.Clear class="search-field-clear" {...play('Clear')}>
            <svg class="search-field-svg" viewBox="0 0 16 16">
              <path d="M4 4l8 8M12 4l-8 8" />
            </svg>
          </SearchField.Clear>
        </SearchField.Root>
      </Field.Root>
      <p class="muted">
        {matches().length} of {countries.length} countries
      </p>
      <ul class="search-field-list">
        <For each={matches()}>{(country) => <li>{country}</li>}</For>
      </ul>
    </div>
  )
}
