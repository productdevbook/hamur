import { describe, expect, it } from 'vitest'
import { Field } from '@base-ui/react/field'
import { createRenderer } from '#test-utils'
import { fireEvent, screen } from '@mui/internal-test-utils'

describe('Field label', () => {
  const { render } = createRenderer()

  it('leaves focus on a help link inside the label', async () => {
    await render(
      <Field.Root>
        <Field.Label nativeLabel={false} render={<div />}>
          Account <a href="#help">Help</a>
        </Field.Label>
        <Field.Control />
      </Field.Root>,
    )
    const link = screen.getByRole('link')
    link.focus()
    await fireEvent.click(link)
    expect(link).toHaveFocus()
  })
})
