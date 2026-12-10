import { createSignal } from 'solid-js'
import { Field } from '@hamur/ui-solid/field'
import { Form } from '@hamur/ui-solid/form'
import { SearchField } from '@hamur/ui-solid/search-field'
import { play } from './_play'

export default function SearchFieldFormExample() {
  const [submitted, setSubmitted] = createSignal('')
  return (
    <Form
      class="stack"
      onFormSubmit={(_values, details) => {
        const form = details.event.target as HTMLFormElement
        setSubmitted([...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&'))
      }}
    >
      <Field.Root name="query" class="field">
        <Field.Label>Search the catalogue</Field.Label>
        <SearchField.Root class="search-field" {...play('Root')}>
          <SearchField.Icon class="search-field-icon" {...play('Icon')}>
            <svg class="search-field-svg" viewBox="0 0 16 16">
              <circle cx="7" cy="7" r="4.5" />
              <path d="m10.5 10.5 3 3" />
            </svg>
          </SearchField.Icon>
          <SearchField.Input
            class="input search-field-input"
            placeholder="Lamps, chairs, rugs"
            {...play('Input')}
          />
          <SearchField.Clear class="search-field-clear" {...play('Clear')}>
            <svg class="search-field-svg" viewBox="0 0 16 16">
              <path d="M4 4l8 8M12 4l-8 8" />
            </svg>
          </SearchField.Clear>
        </SearchField.Root>
        <Field.Description class="muted">Enter submits the form.</Field.Description>
      </Field.Root>
      <div class="row">
        <button class="button" type="submit">
          Search
        </button>
        <button class="button" type="reset">
          Reset
        </button>
      </div>
      {submitted() ? <pre class="output">{submitted()}</pre> : null}
    </Form>
  )
}
