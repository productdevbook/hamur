import * as React from 'react'
import { Form } from '@base-ui/react/form'

export function wrapFormattedInput(
  content: React.ReactNode,
  suffix: string,
  form: 'base' | 'native' | false,
  formProps: Record<string, any>,
) {
  const around = (
    <React.Fragment>
      <button type="button" data-testid={`before${suffix}`}>
        before
      </button>
      {content}
      <button type="button" data-testid={`after${suffix}`}>
        after
      </button>
    </React.Fragment>
  )

  if (form === 'base') {
    return (
      <Form data-testid={`form${suffix}`} {...formProps}>
        {around}
        <button type="submit" data-testid={`submit${suffix}`}>
          Submit
        </button>
        <button type="reset" data-testid={`reset${suffix}`}>
          Reset
        </button>
      </Form>
    )
  }
  if (form === 'native') {
    return (
      <form
        data-testid={`form${suffix}`}
        onSubmit={(event: any) => event.preventDefault()}
        {...formProps}
      >
        {around}
        <button type="submit" data-testid={`submit${suffix}`}>
          Submit
        </button>
        <button type="reset" data-testid={`reset${suffix}`}>
          Reset
        </button>
      </form>
    )
  }
  return <div>{around}</div>
}

export function scratchElements() {
  const cleanups: Array<() => void> = []
  const outsideForm = (id: string) => {
    const element = document.createElement('form')
    element.id = id
    document.body.appendChild(element)
    cleanups.push(() => element.remove())
    return element
  }

  const plainInput = () => {
    const element = document.createElement('input')
    element.type = 'text'
    element.setAttribute('aria-label', 'Scratch')
    document.body.appendChild(element)
    cleanups.push(() => element.remove())
    return element
  }

  return {
    outsideForm,
    plainInput,
    cleanup() {
      while (cleanups.length > 0) cleanups.pop()!()
    },
  }
}
