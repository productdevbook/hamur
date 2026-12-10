import * as React from 'react'
import { Field } from '@hamur/ui-react/field'
import { SearchField } from '@hamur/ui-react/search-field'
import { play } from './_play'

export default function SearchFieldExample() {
  const [searched, setSearched] = React.useState<string | null>(null)
  return (
    <div className="stack">
      <Field.Root className="field">
        <Field.Label>Search the docs</Field.Label>
        <SearchField.Root
          className="search-field"
          defaultValue="dialog"
          {...play('Root', { onSearch: (value: string) => setSearched(value) })}
        >
          <SearchField.Icon className="search-field-icon" {...play('Icon')}>
            <svg className="search-field-svg" viewBox="0 0 16 16">
              <circle cx="7" cy="7" r="4.5" />
              <path d="m10.5 10.5 3 3" />
            </svg>
          </SearchField.Icon>
          <SearchField.Input
            className="input search-field-input"
            placeholder="Components, hooks, guides"
            {...play('Input')}
          />
          <SearchField.Clear className="search-field-clear" {...play('Clear')}>
            <svg className="search-field-svg" viewBox="0 0 16 16">
              <path d="M4 4l8 8M12 4l-8 8" />
            </svg>
          </SearchField.Clear>
        </SearchField.Root>
        <Field.Description className="muted">Enter searches; Escape clears.</Field.Description>
      </Field.Root>
      <p className="muted">
        {searched === null ? 'No search yet' : `Last search: ${searched || '(empty)'}`}
      </p>
    </div>
  )
}
