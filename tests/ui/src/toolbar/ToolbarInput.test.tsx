import { expect, it } from 'vitest'
import { Toolbar } from '@base-ui/react/toolbar'
import { screen } from '@mui/internal-test-utils'
import { createRenderer } from '#test-utils'

const { render } = createRenderer()

function Group({ disabled }: { disabled: boolean }) {
  return (
    <Toolbar.Root>
      <Toolbar.Group disabled={disabled}>
        <Toolbar.Input data-testid="field" />
        <Toolbar.Input data-testid="fixed" readOnly />
      </Toolbar.Group>
    </Toolbar.Root>
  )
}

it('keeps a disabled focusable input read-only until enabled', async () => {
  const { setProps } = await render(<Group disabled />)
  const field = screen.getByTestId('field')
  expect(field).toHaveAttribute('readonly')
  expect(field).not.toHaveAttribute('disabled')
  await setProps({ disabled: false })
  expect(field).not.toHaveAttribute('readonly')
  expect(screen.getByTestId('fixed')).toHaveAttribute('readonly')
})

function Bar({ disabled }: { disabled: boolean }) {
  return (
    <Toolbar.Root disabled={disabled}>
      <Toolbar.Input data-testid="field" />
    </Toolbar.Root>
  )
}

it('follows the root when it is disabled and enabled again', async () => {
  const { setProps } = await render(<Bar disabled={false} />)
  const field = screen.getByTestId('field')
  expect(field).not.toHaveAttribute('readonly')
  await setProps({ disabled: true })
  expect(field).toHaveAttribute('readonly')
  await setProps({ disabled: false })
  expect(field).not.toHaveAttribute('readonly')
})

it('natively disables a non-focusable disabled input', async () => {
  await render(
    <Toolbar.Root>
      <Toolbar.Input disabled focusableWhenDisabled={false} />
    </Toolbar.Root>,
  )
  expect(screen.getByRole('textbox')).toHaveAttribute('disabled')
})
