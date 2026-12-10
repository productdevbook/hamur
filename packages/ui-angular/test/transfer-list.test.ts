import { Component } from '@angular/core'
import { reset } from '@hamur/ui-utils/warn'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { TransferList } from '../src/transfer-list'
import { render, screen } from './helpers'

const UNHANDLED_VALUE = /^(?=[^]*TransferList\.Root)(?=[^]*onValueChange)(?=[^]*readOnly)/
const UNHANDLED_SELECTION = /^(?=[^]*TransferList\.List)(?=[^]*onSelectionChange)/

const LISTS = `
  <div hamurTransferListSource>
    <div hamurTransferListLabel>Available</div>
    <div hamurTransferListList #source="hamurTransferListList">
      @for (item of source.shown(); track item) {
        <div hamurTransferListItem [value]="item">{{ item }}</div>
      }
    </div>
  </div>
  <button hamurTransferListAction action="moveToTarget">Add</button>
  <div hamurTransferListTarget>
    <div hamurTransferListLabel>Chosen</div>
    <div
      hamurTransferListList
      #target="hamurTransferListList"
      data-testid="target"
      SELECTION
    >
      @for (item of target.shown(); track item) {
        <div hamurTransferListItem [value]="item">{{ item }}</div>
      }
    </div>
  </div>`

function lists(selection = '') {
  return LISTS.replace('SELECTION', selection)
}

function warnings(warn: ReturnType<typeof vi.spyOn>, pattern: RegExp) {
  return warn.mock.calls.filter((args: unknown[]) => pattern.test(String(args[0])))
}

async function flushWarnings() {
  await new Promise((resolve) => {
    setTimeout(resolve, 10)
  })
}

describe('TransferList smoke', () => {
  let warn: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    reset()
    warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  })

  afterEach(() => {
    warn.mockRestore()
  })

  it('warns when value is bound without (valueChange) and not readOnly', async () => {
    class Host {
      items = ['Sunroof', 'Tow hitch']
      value = ['Sunroof']
    }
    Component({
      imports: [TransferList],
      template: `<div hamurTransferListRoot aria-label="Upgrades" [items]="items" [value]="value">
        ${lists()}
      </div>`,
    })(Host)
    await render(Host)
    await flushWarnings()
    expect(screen.getByTestId('target')).toHaveTextContent('Sunroof')
    expect(warnings(warn, UNHANDLED_VALUE)).toHaveLength(1)
  })

  it('does not warn when value is bound with (valueChange)', async () => {
    class Host {
      items = ['Sunroof', 'Tow hitch']
      value = ['Sunroof']
    }
    Component({
      imports: [TransferList],
      template: `<div
        hamurTransferListRoot
        aria-label="Upgrades"
        [items]="items"
        [value]="value"
        (valueChange)="value = $event.value"
      >
        ${lists()}
      </div>`,
    })(Host)
    await render(Host)
    await flushWarnings()
    expect(screen.getByTestId('target')).toHaveTextContent('Sunroof')
    expect(warnings(warn, UNHANDLED_VALUE)).toHaveLength(0)
  })

  it('does not warn when value is bound on a readOnly Root', async () => {
    class Host {
      items = ['Sunroof', 'Tow hitch']
      value = ['Sunroof']
    }
    Component({
      imports: [TransferList],
      template: `<div
        hamurTransferListRoot
        aria-label="Upgrades"
        readOnly
        [items]="items"
        [value]="value"
      >
        ${lists()}
      </div>`,
    })(Host)
    await render(Host)
    await flushWarnings()
    expect(warnings(warn, UNHANDLED_VALUE)).toHaveLength(0)
  })

  it('warns when selection is bound on a List without (selectionChange)', async () => {
    class Host {
      items = ['Sunroof', 'Tow hitch']
      chosen = ['Sunroof']
      selection = ['Sunroof']
    }
    Component({
      imports: [TransferList],
      template: `<div
        hamurTransferListRoot
        aria-label="Upgrades"
        [items]="items"
        [defaultValue]="chosen"
      >
        ${lists('[selection]="selection"')}
      </div>`,
    })(Host)
    await render(Host)
    await flushWarnings()
    expect(screen.getByText('Sunroof')).toHaveAttribute('aria-selected', 'true')
    expect(warnings(warn, UNHANDLED_SELECTION)).toHaveLength(1)
  })

  it('does not warn when selection is bound with (selectionChange)', async () => {
    class Host {
      items = ['Sunroof', 'Tow hitch']
      chosen = ['Sunroof']
      selection = ['Sunroof']
    }
    Component({
      imports: [TransferList],
      template: `<div
        hamurTransferListRoot
        aria-label="Upgrades"
        [items]="items"
        [defaultValue]="chosen"
      >
        ${lists('[selection]="selection" (selectionChange)="selection = $event.value"')}
      </div>`,
    })(Host)
    await render(Host)
    await flushWarnings()
    expect(screen.getByText('Sunroof')).toHaveAttribute('aria-selected', 'true')
    expect(warnings(warn, UNHANDLED_SELECTION)).toHaveLength(0)
  })
})
