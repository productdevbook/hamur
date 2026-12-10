import { afterEach, describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'
import '../src/dialog/index'
import '../src/alert-dialog/index'

const tick = () => new Promise((resolve) => setTimeout(resolve, 20))

afterEach(() => {
  document.body.innerHTML = ''
})

async function mount(html: string) {
  const container = document.createElement('div')
  container.innerHTML = html
  document.body.append(container)
  await tick()
  return container
}

describe('Dialog', () => {
  it('marks a dialog inside another one, of either kind, as nested', async () => {
    await mount(`
      <hamur-dialog default-open>
        <hamur-dialog-portal>
          <hamur-dialog-popup id="outer">
            <hamur-alert-dialog default-open>
              <hamur-alert-dialog-portal>
                <hamur-alert-dialog-popup id="inner"></hamur-alert-dialog-popup>
              </hamur-alert-dialog-portal>
            </hamur-alert-dialog>
          </hamur-dialog-popup>
        </hamur-dialog-portal>
      </hamur-dialog>`)
    const outer = document.getElementById('outer')!
    const inner = document.getElementById('inner')!
    expect(outer).not.toHaveAttribute('data-nested')
    expect(outer).toHaveAttribute('data-nested-dialog-open')
    expect(inner).toHaveAttribute('data-nested')
  })

  it('closes the newest of several dialogs open together on each Escape', async () => {
    const sibling = (name: string) => `
      <hamur-dialog default-open>
        <hamur-dialog-portal>
          <hamur-dialog-popup id="${name}"><hamur-dialog-close><button type="button">Close ${name}</button></hamur-dialog-close></hamur-dialog-popup>
        </hamur-dialog-portal>
      </hamur-dialog>`
    await mount(['a', 'b', 'c'].map(sibling).join(''))
    const present = () =>
      ['a', 'b', 'c'].filter(
        (name) => document.getElementById(name) && !document.getElementById(name)!.hidden,
      )
    expect(present()).toEqual(['a', 'b', 'c'])
    await userEvent.keyboard('{Escape}')
    await tick()
    expect(present()).toEqual(['a', 'b'])
    await userEvent.keyboard('{Escape}')
    await tick()
    expect(present()).toEqual(['a'])
  })
})
