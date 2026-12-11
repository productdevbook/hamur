import * as React from 'react'
import { Field } from '@hamur/ui-react/field'
import { SearchField } from '@hamur/ui-react/search-field'
import { play } from './_play'

export default function SearchFieldControlledExample() {
  const [value, setValue] = React.useState('headless')
  const [reason, setReason] = React.useState<string | null>(null)
  return (
    <div className="stack">
      <Field.Root className="field">
        <Field.Label>Search packages</Field.Label>
        <SearchField.Root
          className="search-field"
          value={value}
          {...play('Root', {
            onValueChange: (next: string, details: { reason: string }) => {
              setValue(next)
              setReason(details.reason)
            },
          })}
        >
          <SearchField.Icon className="search-field-icon" {...play('Icon')}>
            <svg className="search-field-svg" viewBox="0 0 16 16">
              <circle cx="7" cy="7" r="4.5" />
              <path d="m10.5 10.5 3 3" />
            </svg>
          </SearchField.Icon>
          <SearchField.Input className="input search-field-input" {...play('Input')} />
          <SearchField.Clear className="search-field-clear" {...play('Clear')}>
            <svg className="search-field-svg" viewBox="0 0 16 16">
              <path d="M4 4l8 8M12 4l-8 8" />
            </svg>
          </SearchField.Clear>
        </SearchField.Root>
      </Field.Root>
      <div className="row">
        <button
          className="button"
          type="button"
          onClick={() => {
            setValue('headless')
            setReason(null)
          }}
        >
          Reset
        </button>
      </div>
      <p className="muted">Value: {value || '(empty)'}</p>
      <p className="muted">Reason: {reason ?? 'set by the app'}</p>
    </div>
  )
}
