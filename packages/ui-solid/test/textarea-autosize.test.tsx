import { render } from '@solidjs/testing-library'
import type { TextareaAutosizeActions } from '@hamur/ui-core'
import { TextareaAutosize } from '../src/textarea-autosize'

describe('TextareaAutosize', () => {
  it('writes rows from the initial line count, within maxRows', () => {
    const { container } = render(() => (
      <TextareaAutosize defaultValue={'a\nb\nc'} minRows={1} maxRows={2} />
    ))

    expect(container.querySelector('textarea')?.getAttribute('rows')).toBe('2')
  })

  it('sets updateHeight() on actionsRef', () => {
    const actionsRef: { current: TextareaAutosizeActions | null } = { current: null }
    render(() => <TextareaAutosize actionsRef={actionsRef} />)

    expect(typeof actionsRef.current?.updateHeight).toBe('function')
  })
})
