import { Component } from '@angular/core'
import { describe, expect, it, vi } from 'vitest'
import { ContextMenu } from '../src/context-menu'
import { GridList } from '../src/grid-list'
import { fireEvent, flush, render, screen, waitFor } from './helpers'

describe('GridList smoke', () => {
  it('navigates rows, enters their controls and selects from a template', async () => {
    const onValueChange = vi.fn()
    const onAction = vi.fn()
    @Component({
      imports: [GridList],
      template: `<div
        hamurGridListRoot
        aria-label="Files"
        selectable
        (valueChange)="onValueChange($event)"
      >
        <div hamurGridListItem value="report" [onAction]="onAction">
          <div hamurGridListItemContent>
            <span hamurGridListItemText>Report.pdf</span>
            <span hamurGridListItemDescription>2 MB</span>
            <button type="button">Share</button>
          </div>
        </div>
        <div hamurGridListItem value="notes">
          <div hamurGridListItemContent><span hamurGridListItemText>Notes.txt</span></div>
        </div>
      </div>`,
    })
    class Host {
      onValueChange = onValueChange
      onAction = onAction
    }
    const { user } = await render(Host)
    const report = screen.getByRole('row', { name: 'Report.pdf' })
    const notes = screen.getByRole('row', { name: 'Notes.txt' })
    expect(report).toHaveAccessibleDescription('2 MB')
    expect(screen.getByRole('grid').nextElementSibling).toHaveAttribute('role', 'status')

    await user.keyboard('{Tab}')
    expect(report).toHaveFocus()
    await user.keyboard('{ArrowRight}')
    expect(screen.getByRole('button', { name: 'Share' })).toHaveFocus()
    await user.keyboard('{Escape}')
    expect(report).toHaveFocus()

    await user.keyboard('{Enter}')
    await flush()
    expect(onAction).toHaveBeenCalledTimes(1)
    expect(onAction.mock.calls[0][0].reason).toBe('keyboard')
    expect(onValueChange).not.toHaveBeenCalled()

    await user.keyboard('{ArrowDown}')
    expect(notes).toHaveFocus()
    await user.keyboard('{Enter}')
    await flush()
    expect(onValueChange.mock.calls[0][0].value).toBe('notes')
    expect(notes).toHaveAttribute('aria-selected', 'true')
    expect(report).toHaveAttribute('aria-selected', 'false')
  })

  // Upstream renders the row as `ContextMenu.Trigger` (`render={<ContextMenu.Trigger />}`); a
  // directive cannot replace its host, so both directives sit on one element.
  it("a row that is a ContextMenu trigger opens its menu on contextmenu, and the menu's arrow keys do not move rows", async () => {
    @Component({
      imports: [GridList, ContextMenu],
      template: `<div hamurGridListRoot [attr.aria-label]="label">
        <ng-container hamurContextMenuRoot>
          <div hamurGridListItem hamurContextMenuTrigger value="report" data-testid="row-report">
            <div hamurGridListItemContent><span hamurGridListItemText>Report.pdf</span></div>
          </div>
          <ng-template hamurMenuPortal>
            <div hamurMenuPositioner>
              <div hamurMenuPopup data-testid="context-menu">
                <div hamurMenuItem>Rename</div>
                <div hamurMenuItem>Delete</div>
              </div>
            </div>
          </ng-template>
        </ng-container>
        <div hamurGridListItem value="notes" data-testid="row-notes">
          <div hamurGridListItemContent><span hamurGridListItemText>Notes.txt</span></div>
        </div>
      </div>`,
    })
    class Host {
      label = 'Files'
    }
    const { user } = await render(Host)
    const report = screen.getByTestId('row-report')
    expect(report).toHaveAttribute('role', 'row')
    expect(screen.queryByTestId('context-menu')).toBe(null)
    await user.tab()
    expect(report).toHaveFocus()
    await fireEvent.contextMenu(report, { clientX: 10, clientY: 10, button: 2 })
    const popup = await screen.findByTestId('context-menu')
    await waitFor(() => {
      expect(popup.contains(document.activeElement)).toBe(true)
    })
    await user.keyboard('{ArrowDown}')
    expect(popup.contains(document.activeElement)).toBe(true)
    expect(screen.getByTestId('row-notes')).not.toHaveFocus()
  })
})
