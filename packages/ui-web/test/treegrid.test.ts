import { afterEach, describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'
import '../src/treegrid/index'

const tick = () => new Promise((resolve) => setTimeout(resolve, 20))

const initial = (): Record<string, string[] | null | undefined> => ({
  src: ['app', 'lib'],
  lib: ['util'],
  docs: null,
})
let CHILDREN = initial()

afterEach(() => {
  document.body.innerHTML = ''
  CHILDREN = initial()
})

const rowOf = (value: string) => {
  const name = [...document.querySelectorAll<HTMLElement>('tbody tr')].find(
    (row) => row.dataset.value === value,
  )
  if (!name) throw new Error(`no row ${value}`)
  return name
}
const values = () =>
  [...document.querySelectorAll<HTMLElement>('tbody tr')].map((r) => r.dataset.value)

/** A treegrid of `src` (`app`, `lib` holding `util`), `docs` and `readme`, its Body rendering each visible row. */
async function mount(root = '', render?: (row: { value: string }) => HTMLElement) {
  document.body.innerHTML = `<hamur-treegrid ${root}><table aria-label="Files"><thead data-slot="treegrid-header"><tr data-slot="treegrid-row"><th data-slot="treegrid-column-header" column="name">Name</th><th data-slot="treegrid-column-header" column="size">Size</th></tr></thead><tbody data-slot="treegrid-body"></tbody></table></hamur-treegrid>`
  const host = document.querySelector<HTMLElement & Record<string, any>>('hamur-treegrid')!
  host.items = ['src', 'docs', 'readme']
  host.getItemChildren = (value: string) => CHILDREN[value]
  const body = document.querySelector<HTMLElement & Record<string, any>>('tbody')!
  const make =
    render ??
    ((row: { value: string }) => {
      const tr = document.createElement('tr')
      tr.dataset.value = row.value
      tr.innerHTML = `<th data-slot="treegrid-row-header"><hamur-treegrid-row-toggle>+</hamur-treegrid-row-toggle><hamur-treegrid-row-checkbox>x</hamur-treegrid-row-checkbox>${row.value}</th><td data-slot="treegrid-cell">1 KB</td>`
      return tr
    })
  body.renderRow = make
  await tick()
  return { host, body }
}

describe('Treegrid web', () => {
  it('renders a row for each visible item with its level, position and expansion', async () => {
    await mount()
    expect(values()).toEqual(['src', 'docs', 'readme'])
    const src = rowOf('src')
    expect(src).toHaveAttribute('role', 'row')
    expect(src).toHaveAttribute('aria-level', '1')
    expect(src).toHaveAttribute('aria-posinset', '1')
    expect(src).toHaveAttribute('aria-setsize', '3')
    expect(src).toHaveAttribute('aria-expanded', 'false')
    expect(rowOf('readme')).not.toHaveAttribute('aria-expanded')
    expect(document.querySelector('hamur-treegrid table')).toHaveAttribute('role', 'treegrid')
  })

  it('indents the row header by the row level', async () => {
    await mount('default-expanded="[]"')
    const header = rowOf('src').querySelector<HTMLElement>('th')!
    expect(header.style.getPropertyValue('--treegrid-row-level')).toBe('1')
  })

  it('opens the children of a row a toggle is pressed on, in tree order', async () => {
    await mount()
    await userEvent.click(rowOf('src').querySelector('hamur-treegrid-row-toggle')!)
    await tick()
    expect(values()).toEqual(['src', 'app', 'lib', 'docs', 'readme'])
    expect(rowOf('src')).toHaveAttribute('aria-expanded', 'true')
    expect(rowOf('app')).toHaveAttribute('aria-level', '2')
  })

  it('opens and closes a row with the arrow keys', async () => {
    await mount()
    rowOf('src').focus()
    await userEvent.keyboard('{ArrowRight}')
    await tick()
    expect(values()).toEqual(['src', 'app', 'lib', 'docs', 'readme'])
    await userEvent.keyboard('{ArrowLeft}')
    await tick()
    expect(values()).toEqual(['src', 'docs', 'readme'])
  })

  it('keeps the element of a row that stays visible and renders each row once', async () => {
    const render = vi.fn((row: { value: string }) => {
      const tr = document.createElement('tr')
      tr.dataset.value = row.value
      tr.innerHTML = `<th data-slot="treegrid-row-header"><hamur-treegrid-row-toggle>+</hamur-treegrid-row-toggle>${row.value}</th>`
      return tr
    })
    await mount('', render)
    const readme = rowOf('readme')
    expect(render).toHaveBeenCalledTimes(3)
    await userEvent.click(rowOf('src').querySelector('hamur-treegrid-row-toggle')!)
    await tick()
    expect(render).toHaveBeenCalledTimes(5)
    expect(rowOf('readme')).toBe(readme)
  })

  it('renders the rows when renderRow is set after the treegrid is bound', async () => {
    const { body } = await mount()
    body.renderRow = (row: { value: string }) => {
      const tr = document.createElement('tr')
      tr.dataset.value = `${row.value}!`
      tr.innerHTML = `<th data-slot="treegrid-row-header">${row.value}</th>`
      return tr
    }
    await tick()
    expect(values()).toEqual(['src!', 'docs!', 'readme!'])
  })

  it('checks the descendants of a row checked under cascade', async () => {
    const { host } = await mount('selectable multiple cascade default-expanded="[]"')
    const changes: unknown[] = []
    host.addEventListener('valuechange', (event) =>
      changes.push((event as CustomEvent).detail.value),
    )
    await userEvent.click(rowOf('src').querySelector('hamur-treegrid-row-toggle')!)
    await tick()
    await userEvent.click(rowOf('src').querySelector('hamur-treegrid-row-checkbox')!)
    await tick()
    expect(changes.at(-1)).toEqual(expect.arrayContaining(['src', 'app', 'lib', 'util']))
    expect(rowOf('app')).toHaveAttribute('aria-selected', 'true')
  })

  it('loads the children of a row whose children are not loaded when it opens', async () => {
    const { host } = await mount()
    host.loadChildren = vi.fn(async (item: string) => {
      CHILDREN[item] = ['guide']
      return undefined
    })
    await userEvent.click(rowOf('docs').querySelector('hamur-treegrid-row-toggle')!)
    await tick()
    expect(host.loadChildren).toHaveBeenCalledTimes(1)
    expect(values()).toEqual(['src', 'docs', 'guide', 'readme'])
  })
})
