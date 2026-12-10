import { flush } from 'solid-js'
import { render } from '@solidjs/testing-library'
import { AlertDialog } from '../src/alert-dialog'

/** Waits for Solid's flush and the frame-deferred work (focus, transitions) that follows it. */
async function settle() {
  flush()
  await Promise.resolve()
  flush()
  await new Promise((resolve) => setTimeout(resolve, 30))
  flush()
}

/** Polls until `condition` holds. */
async function until(condition: () => boolean) {
  for (let attempt = 0; attempt < 100 && !condition(); attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 10))
    flush()
  }
}

const byId = (id: string) => document.querySelector(`[data-testid="${id}"]`) as HTMLElement | null

describe('Solid AlertDialog', () => {
  it('has the alertdialog role and ignores outside presses', async () => {
    render(() => (
      <AlertDialog.Root defaultOpen>
        <AlertDialog.Portal>
          <AlertDialog.Popup data-testid="popup">
            <AlertDialog.Title>Sure?</AlertDialog.Title>
            <AlertDialog.Close data-testid="close">Cancel</AlertDialog.Close>
          </AlertDialog.Popup>
        </AlertDialog.Portal>
      </AlertDialog.Root>
    ))
    await until(() => byId('popup') != null)
    expect(byId('popup')!.getAttribute('role')).toBe('alertdialog')

    document.body.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await settle()
    expect(byId('popup')).not.toBe(null)

    byId('close')!.click()
    await until(() => byId('popup') == null)
    expect(byId('popup')).toBe(null)
  })
})
