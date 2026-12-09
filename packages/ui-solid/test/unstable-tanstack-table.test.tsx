import { createRoot, createSignal, flush } from 'solid-js'
import { render } from '@solidjs/web'
import { FlexRender, createTable, tableReactivity } from '../src/unstable-tanstack-table'

// The bindings without TanStack: table-core's own use of them is covered by the styled Data Table's
// tests (packages/ui/test/solid/data-table.test.tsx), which run the real `constructTable`.
// Writes go outside the root: Solid 2 refuses one in an owned scope, as a component's body.
function inRoot<T>(create: () => T) {
  let dispose: (() => void) | undefined
  const value = createRoot((disposeRoot) => {
    dispose = disposeRoot
    return create()
  })
  return { value, dispose: dispose! }
}

describe('tableReactivity', () => {
  it('keeps a state slice in a signal that takes values and updaters', () => {
    const { value: atom, dispose } = inRoot(() =>
      tableReactivity().createWritableAtom({ pageIndex: 0 }),
    )
    expect(atom.get()).toEqual({ pageIndex: 0 })
    atom.set({ pageIndex: 2 })
    flush()
    expect(atom.get()).toEqual({ pageIndex: 2 })
    atom.set((previous: { pageIndex: number }) => ({ pageIndex: previous.pageIndex + 1 }))
    flush()
    expect(atom()).toEqual({ pageIndex: 3 })
    dispose()
  })

  it('derives a slice in a memo that follows its sources and keeps an equal value', () => {
    const { value, dispose } = inRoot(() => {
      const reactivity = tableReactivity()
      const source = reactivity.createWritableAtom(1)
      const derived = reactivity.createReadonlyAtom(() => ({ odd: source.get() % 2 === 1 }), {
        compare: (a: { odd: boolean }, b: { odd: boolean }) => a.odd === b.odd,
      })
      return { source, derived }
    })
    const first = value.derived.get()
    expect(first).toEqual({ odd: true })
    value.source.set(3)
    flush()
    expect(value.derived.get()).toBe(first)
    value.source.set(4)
    flush()
    expect(value.derived.get()).toEqual({ odd: false })
    dispose()
  })

  it('notifies a subscriber of each change until it unsubscribes', () => {
    const listener = vi.fn()
    const { value, dispose } = inRoot(() => {
      const atom = tableReactivity().createWritableAtom('a')
      return { atom, subscription: atom.subscribe(listener) }
    })
    flush()
    value.atom.set('b')
    flush()
    expect(listener).toHaveBeenLastCalledWith('b')
    value.subscription.unsubscribe()
    const calls = listener.mock.calls.length
    value.atom.set('c')
    flush()
    expect(listener.mock.calls.length).toBe(calls)
    dispose()
  })
})

describe('createTable', () => {
  it('passes the bindings in the features and keeps the options live through their getters', () => {
    const [rows, setRows] = createSignal([1])
    const { value: table, dispose } = inRoot(() =>
      createTable(
        (options: { features: object; data: number[] }) => ({
          // table-core copies the options, which loses their getters.
          options: { ...options },
          features: options.features as { coreReactivityFeature?: unknown; own: boolean },
        }),
        {
          features: { own: true },
          get data() {
            return rows()
          },
        },
      ),
    )
    expect(table.features.own).toBe(true)
    expect(table.features.coreReactivityFeature).toMatchObject({ createOptionsStore: false })
    expect((table.options as { data: number[] }).data).toEqual([1])
    setRows([1, 2])
    flush()
    expect((table.options as { data: number[] }).data).toEqual([1, 2])
    dispose()
  })
})

describe('createTable in a component', () => {
  // table-core copies the options once; the setup fails a test on Solid's untracked-read
  // diagnostic, which that copy of a signal-backed getter would log in the component.
  it('copies the options without an untracked read in the component', () => {
    const [rows] = createSignal([1, 2])
    function Table() {
      const table = createTable(
        (options: { features: object; data: number[] }) => ({ ...options }),
        {
          features: {},
          get data() {
            return rows()
          },
        },
      )
      return <>{table.data.length}</>
    }
    const container = document.createElement('div')
    const dispose = render(() => <Table />, container)
    expect(container.textContent).toBe('2')
    dispose()
  })
})

function cellOf(template: unknown) {
  return { column: { columnDef: { cell: template } }, getContext: () => ({ value: 'x' }) }
}

describe('FlexRender', () => {
  it('renders a string template as text and a function template as a component of its context', () => {
    const container = document.createElement('div')
    const dispose = render(
      () => (
        <>
          <FlexRender cell={cellOf('Status')} />
          <FlexRender
            cell={cellOf((context: { value: string }) => (
              <b>{context.value}</b>
            ))}
          />
          <FlexRender cell={cellOf(undefined)} />
        </>
      ),
      container,
    )
    expect(container.innerHTML).toBe('Status<b>x</b>')
    dispose()
  })

  it('renders the header template of a header', () => {
    const container = document.createElement('div')
    const header = { column: { columnDef: { header: 'Email' } }, getContext: () => ({}) }
    const dispose = render(() => <FlexRender header={header} />, container)
    expect(container.textContent).toBe('Email')
    dispose()
  })
})
