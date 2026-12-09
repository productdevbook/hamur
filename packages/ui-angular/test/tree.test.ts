import { Component } from '@angular/core'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { Tree } from '../src/tree'
import { flush, render, screen } from './helpers'

describe('Tree smoke', () => {
  it('navigates, expands and selects the items of a template', async () => {
    const onValueChange = vi.fn()
    @Component({
      imports: [Tree],
      template: `<div
        hamurTreeRoot
        aria-label="Files"
        name="file"
        (valueChange)="onValueChange($event)"
      >
        <div hamurTreeItem value="src">
          <div hamurTreeItemContent>
            <span hamurTreeItemToggle></span>
            <span hamurTreeItemText>src</span>
          </div>
          <div hamurTreeGroup>
            <div hamurTreeItem value="index">
              <div hamurTreeItemContent><span hamurTreeItemText>index.ts</span></div>
            </div>
          </div>
        </div>
        <div hamurTreeItem value="docs">
          <div hamurTreeItemContent><span hamurTreeItemText>docs</span></div>
        </div>
      </div>`,
    })
    class Host {
      onValueChange = onValueChange
    }
    await render(Host)
    const user = userEvent.setup()
    const src = screen.getByRole('treeitem', { name: 'src' })
    expect(src).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('treeitem', { name: 'index.ts' })).toBeNull()

    await user.keyboard('{Tab}')
    expect(src).toHaveFocus()
    await user.keyboard('{ArrowRight}')
    await flush()
    expect(src).toHaveAttribute('aria-expanded', 'true')
    await user.keyboard('{ArrowDown}')
    await flush()
    const index = screen.getByRole('treeitem', { name: 'index.ts' })
    expect(index).toHaveFocus()
    expect(index).toHaveAttribute('aria-level', '2')

    await user.keyboard('{Enter}')
    await flush()
    expect(onValueChange.mock.calls[0][0].value).toBe('index')
    expect(index).toHaveAttribute('aria-selected', 'true')
    expect(document.querySelector<HTMLInputElement>('input[name="file"]')!.value).toBe('index')
  })
})
