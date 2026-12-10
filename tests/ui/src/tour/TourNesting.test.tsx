import { describe, expect, it, vi } from 'vitest'
import { Dialog } from '@base-ui/react/dialog'
import { Select } from '@base-ui/react/select'
import { Tour } from '@base-ui/react/tour'
import { createRenderer } from '#test-utils'
import { screen, waitFor } from '@mui/internal-test-utils'
import { settle, waitForClosed, waitForStep } from './fixtures'

const DIALOG_STEPS = [
  { id: 'name', target: '#dialog-name', data: { title: 'Name' } },
  { id: 'save', target: '#dialog-save', data: { title: 'Save' } },
]

function TourParts() {
  return (
    <Tour.Portal>
      <Tour.Backdrop data-testid="backdrop" />
      <Tour.Positioner>
        <Tour.Popup data-testid="popup">
          <Tour.Title>Tip</Tour.Title>
          <Tour.Progress data-testid="progress" />
          <Tour.Next data-testid="next" />
          <Tour.Close data-testid="close" />
        </Tour.Popup>
      </Tour.Positioner>
    </Tour.Portal>
  )
}

function TourInDialog(props: { onDialogOpenChange?: any; onTourOpenChange?: any }) {
  return (
    <Dialog.Root defaultOpen onOpenChange={props.onDialogOpenChange}>
      <Dialog.Portal>
        <Dialog.Popup data-testid="dialog">
          <Dialog.Title>Profile</Dialog.Title>
          <input id="dialog-name" data-testid="dialog-name" />
          <button type="button" id="dialog-save">
            Save
          </button>
          <Tour.Root steps={DIALOG_STEPS} onOpenChange={props.onTourOpenChange}>
            <Tour.Trigger data-testid="trigger">Show me</Tour.Trigger>
            <TourParts />
          </Tour.Root>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

function SelectInTarget(props: { onTourOpenChange?: any; onSelectOpenChange?: any }) {
  return (
    <div>
      <div id="select-target" data-testid="select-target">
        <Select.Root defaultValue="apple" onOpenChange={props.onSelectOpenChange}>
          <Select.Trigger data-testid="select-trigger">
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup data-testid="select-popup">
                <Select.Item value="apple">Apple</Select.Item>
                <Select.Item value="pear">Pear</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      </div>
      <Tour.Root
        steps={[{ id: 'pick', target: '#select-target' }]}
        defaultOpen
        modal="trap-focus"
        onOpenChange={props.onTourOpenChange}
      >
        <TourParts />
      </Tour.Root>
    </div>
  )
}

/**
 * A Tour inside an open Dialog's popup, and a Select opened from inside the target, which is a
 * child of the tour's floating tree. Decisions 47 and 48, and group 14 of the Neutral test suite
 * in `docs/design/log/tour.md`.
 */
describe('Tour nesting', () => {
  const { render } = createRenderer()

  it('runs a Tour inside an open Dialog without closing the Dialog on the tour presses', async () => {
    const onDialogOpenChange = vi.fn()
    const onTourOpenChange = vi.fn()
    const { user } = await render(
      <TourInDialog onDialogOpenChange={onDialogOpenChange} onTourOpenChange={onTourOpenChange} />,
    )
    await user.click(screen.getByTestId('trigger'))
    await waitForStep('1 of 2')
    await user.click(screen.getByTestId('next'))
    await waitForStep('2 of 2')
    await user.click(screen.getByTestId('backdrop'))
    await user.click(screen.getByTestId('close'))
    await waitForClosed()
    expect(onTourOpenChange.mock.lastCall![1].reason).toBe('close-press')
    await settle()
    expect(onDialogOpenChange).not.toHaveBeenCalled()
    expect(screen.getByTestId('dialog')).toBeInTheDocument()
  })

  it('closes the Tour and not the Dialog on Escape', async () => {
    const onDialogOpenChange = vi.fn()
    const onTourOpenChange = vi.fn()
    const { user } = await render(
      <TourInDialog onDialogOpenChange={onDialogOpenChange} onTourOpenChange={onTourOpenChange} />,
    )
    await user.click(screen.getByTestId('trigger'))
    await waitForStep('1 of 2')
    await waitFor(() => {
      expect(screen.getByTestId('popup')).toHaveFocus()
    })
    await user.keyboard('{Escape}')
    await waitForClosed()
    expect(onTourOpenChange.mock.lastCall![1].reason).toBe('escape-key')
    await settle()
    expect(onDialogOpenChange).not.toHaveBeenCalled()
    expect(screen.getByTestId('dialog')).toBeInTheDocument()
  })

  it('opens a Select inside the target, closes it first on Escape, and keeps the tour open', async () => {
    const onTourOpenChange = vi.fn()
    const onSelectOpenChange = vi.fn()
    const { user } = await render(
      <SelectInTarget
        onTourOpenChange={onTourOpenChange}
        onSelectOpenChange={onSelectOpenChange}
      />,
    )
    await waitForStep('1 of 1')
    await user.click(screen.getByTestId('select-trigger'))
    await waitFor(() => {
      expect(screen.getByTestId('select-popup')).toContainElement(
        document.activeElement as HTMLElement,
      )
    })
    expect(onTourOpenChange).not.toHaveBeenCalled()

    await user.keyboard('{Escape}')
    await waitFor(() => {
      expect(onSelectOpenChange).toHaveBeenLastCalledWith(false, expect.anything())
    })
    await settle()
    expect(onTourOpenChange).not.toHaveBeenCalled()
    expect(screen.getByTestId('popup')).toBeInTheDocument()

    await user.keyboard('{Escape}')
    await waitForClosed()
    expect(onTourOpenChange.mock.lastCall![1].reason).toBe('escape-key')
  })

  it('keeps the tour open when an item of the Select inside the target is chosen', async () => {
    const onTourOpenChange = vi.fn()
    const { user } = await render(<SelectInTarget onTourOpenChange={onTourOpenChange} />)
    await waitForStep('1 of 1')
    await user.click(screen.getByTestId('select-trigger'))
    await user.click(await screen.findByRole('option', { name: 'Pear' }))
    await settle()
    expect(onTourOpenChange).not.toHaveBeenCalled()
    expect(screen.getByTestId('popup')).toBeInTheDocument()
  })
})
