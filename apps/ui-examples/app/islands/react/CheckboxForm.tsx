import * as React from 'react'
import { Checkbox } from '@hamur/ui-react/checkbox'
import { play } from './_play'

const topics = [
  { value: 'releases', label: 'Product releases', checked: true },
  { value: 'security', label: 'Security advisories', checked: true },
  { value: 'events', label: 'Community events', checked: false },
]

export default function CheckboxFormExample() {
  const [submitted, setSubmitted] = React.useState('')
  return (
    <form
      className="stack"
      onSubmit={(event) => {
        event.preventDefault()
        const form = event.currentTarget
        setSubmitted(
          [...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&') || 'no topics',
        )
      }}
    >
      <div className="checkbox-tree" role="group" aria-label="Email me about">
        {topics.map((topic) => (
          <label className="row" key={topic.value}>
            <Checkbox.Root
              aria-label={topic.label}
              className="checkbox"
              name="topics"
              value={topic.value}
              defaultChecked={topic.checked}
              {...play('Root')}
            >
              <Checkbox.Indicator className="checkbox-indicator" {...play('Indicator')}>
                ✓
              </Checkbox.Indicator>
            </Checkbox.Root>
            {topic.label}
          </label>
        ))}
      </div>
      <button className="button" type="submit">
        Subscribe
      </button>
      {submitted ? <pre className="output">{submitted}</pre> : null}
    </form>
  )
}
