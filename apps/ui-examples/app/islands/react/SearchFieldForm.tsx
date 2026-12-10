import * as React from 'react'
import { Field } from '@hamur/ui-react/field'
import { Form } from '@hamur/ui-react/form'
import { SearchField } from '@hamur/ui-react/search-field'
import { play } from './_play'

export default function SearchFieldFormExample() {
  const [submitted, setSubmitted] = React.useState('')
  return (
    <Form
      className="stack"
      onFormSubmit={(_values, details) => {
        const form = details.event.target as HTMLFormElement
        setSubmitted([...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&'))
      }}
    >
      <Field.Root name="query" className="field">
        <Field.Label>Search the catalogue</Field.Label>
        <SearchField.Root className="search-field" {...play('Root')}>
          <SearchField.Icon className="search-field-icon" {...play('Icon')}>
            <svg className="search-field-svg" viewBox="0 0 16 16">
              <circle cx="7" cy="7" r="4.5" />
              <path d="m10.5 10.5 3 3" />
            </svg>
          </SearchField.Icon>
          <SearchField.Input
            className="input search-field-input"
            placeholder="Lamps, chairs, rugs"
            {...play('Input')}
          />
          <SearchField.Clear className="search-field-clear" {...play('Clear')}>
            <svg className="search-field-svg" viewBox="0 0 16 16">
              <path d="M4 4l8 8M12 4l-8 8" />
            </svg>
          </SearchField.Clear>
        </SearchField.Root>
        <Field.Description className="muted">Enter submits the form.</Field.Description>
      </Field.Root>
      <div className="row">
        <button className="button" type="submit">
          Search
        </button>
        <button className="button" type="reset">
          Reset
        </button>
      </div>
      {submitted ? <pre className="output">{submitted}</pre> : null}
    </Form>
  )
}
