import * as React from 'react'
import { Field } from '@hamur/ui-react/field'
import { SearchField } from '@hamur/ui-react/search-field'
import { play } from './_play'

const countries = ['Argentina', 'Brazil', 'Canada', 'Denmark', 'Egypt', 'France', 'Japan', 'Kenya']

export default function SearchFieldFilterExample() {
  const [query, setQuery] = React.useState('')
  const matches = countries.filter((country) =>
    country.toLowerCase().includes(query.trim().toLowerCase()),
  )
  return (
    <div className="stack">
      <Field.Root className="field">
        <Field.Label>Filter countries</Field.Label>
        <SearchField.Root
          className="search-field"
          value={query}
          {...play('Root', { onValueChange: (next: string) => setQuery(next) })}
        >
          <SearchField.Icon className="search-field-icon" {...play('Icon')}>
            <svg className="search-field-svg" viewBox="0 0 16 16">
              <circle cx="7" cy="7" r="4.5" />
              <path d="m10.5 10.5 3 3" />
            </svg>
          </SearchField.Icon>
          <SearchField.Input
            className="input search-field-input"
            placeholder="Type a name"
            {...play('Input')}
          />
          <SearchField.Clear className="search-field-clear" {...play('Clear')}>
            <svg className="search-field-svg" viewBox="0 0 16 16">
              <path d="M4 4l8 8M12 4l-8 8" />
            </svg>
          </SearchField.Clear>
        </SearchField.Root>
      </Field.Root>
      <p className="muted">
        {matches.length} of {countries.length} countries
      </p>
      <ul className="search-field-list">
        {matches.map((country) => (
          <li key={country}>{country}</li>
        ))}
      </ul>
    </div>
  )
}
