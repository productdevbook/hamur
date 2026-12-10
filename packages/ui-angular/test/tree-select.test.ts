import { Component } from '@angular/core'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { TreeSelect } from '../src/tree-select'
import { flush, render, screen } from './helpers'

describe('TreeSelect smoke', () => {
  it('opens the tree from the trigger and shows the picked item', async () => {
    @Component({
      imports: [TreeSelect],
      template: `<ng-container hamurTreeSelectRoot>
        <button hamurTreeSelectTrigger aria-label="Folder">
          <span hamurTreeSelectValue placeholder="Choose" data-testid="value"></span>
        </button>
        <ng-template hamurTreeSelectPortal>
          <div hamurTreeSelectPositioner>
            <div hamurTreeSelectPopup>
              <div hamurTreeSelectTree aria-label="Folders">
                <div hamurTreeSelectItem value="src">
                  <div hamurTreeSelectItemContent><span hamurTreeSelectItemText>src</span></div>
                </div>
                <div hamurTreeSelectItem value="docs">
                  <div hamurTreeSelectItemContent><span hamurTreeSelectItemText>docs</span></div>
                </div>
              </div>
            </div>
          </div>
        </ng-template>
      </ng-container>`,
    })
    class Host {}
    await render(Host)
    const user = userEvent.setup()
    const trigger = screen.getByRole('combobox', { name: 'Folder' })
    expect(trigger).toHaveAttribute('aria-haspopup', 'tree')
    expect(screen.getByTestId('value').textContent).toBe('Choose')

    await user.click(trigger)
    await flush()
    expect(trigger).toHaveAttribute('aria-expanded', 'true')
    await user.click(screen.getByRole('treeitem', { name: 'docs' }))
    await flush()
    expect(screen.getByTestId('value').textContent).toBe('docs')
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
  })
})
