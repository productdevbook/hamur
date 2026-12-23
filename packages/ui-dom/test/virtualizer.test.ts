// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { VirtualizerController } from '../src/virtualizer'
import type { VirtualizerControllerParams, VirtualizerRenderSnapshot } from '../src/virtualizer'
import {
  createVirtualizerRegistry,
  watchVirtualizers,
  withVirtualizerHighlight,
} from '../src/virtualizer-host'

/**
 * The controller against a fake scroller: the test sets its client size, and a fake
 * `ResizeObserver` reports the sizes the test gives each row. A small adapter draws the snapshot
 * as row wrappers with their measuring refs, as the adapters do.
 */

class FakeResizeObserver {
  static instances: FakeResizeObserver[] = []
  observed = new Set<Element>()

  constructor(private callback: ResizeObserverCallback) {
    FakeResizeObserver.instances.push(this)
  }

  observe(element: Element) {
    this.observed.add(element)
  }

  unobserve(element: Element) {
    this.observed.delete(element)
  }

  disconnect() {
    this.observed.clear()
  }

  static report(sizes: Map<Element, number>) {
    for (const observer of FakeResizeObserver.instances) {
      const entries = Array.from(sizes)
        .filter(([element]) => observer.observed.has(element))
        .map(([target, size]) => ({
          target,
          borderBoxSize: [{ blockSize: size, inlineSize: size }],
        }))
      if (entries.length > 0) {
        observer.callback(entries as unknown as ResizeObserverEntry[], observer as never)
      }
    }
  }
}

const cleanups: Array<() => void> = []

beforeEach(() => {
  FakeResizeObserver.instances = []
  ;(window as any).ResizeObserver = FakeResizeObserver
})

afterEach(() => {
  cleanups.splice(0).forEach((cleanup) => cleanup())
  document.body.innerHTML = ''
  delete (window as any).ResizeObserver
  vi.restoreAllMocks()
  vi.useRealTimers()
})

function frame() {
  return new Promise((resolve) => requestAnimationFrame(() => resolve(undefined)))
}

function setup(overrides: Partial<VirtualizerControllerParams> & { viewport?: number } = {}) {
  const { viewport = 256, ...rest } = overrides
  const params: VirtualizerControllerParams = {
    collection: Array.from({ length: 1000 }, (_, index) => index),
    getItemKey: undefined,
    groupSizes: null,
    getGroupKey: undefined,
    layout: 'list',
    orientation: 'vertical',
    columns: 1,
    itemSize: undefined,
    estimatedItemSize: 32,
    estimatedGroupHeaderSize: undefined,
    columnCount: undefined,
    columnWidth: undefined,
    estimatedColumnWidth: 120,
    columnOverscanPx: undefined,
    overscanPx: undefined,
    activeItem: null,
    keepMounted: [],
    setSize: 1000,
    itemAria: 'set',
    anchor: 'start',
    scrollElement: 'self',
    direction: 'ltr',
    initialIndex: undefined,
    initialItemCount: 15,
    initialSnapshot: undefined,
    enabled: true,
    endReachedThreshold: 0,
    startReachedThreshold: 0,
    onEndReached: undefined,
    onStartReached: undefined,
    onRangeChange: undefined,
    ...rest,
  }
  if (rest.setSize == null) {
    params.setSize = params.collection.length
  }
  const controller = new VirtualizerController(() => params)
  const element = document.createElement('div')
  document.body.appendChild(element)
  Object.defineProperty(element, 'clientHeight', { configurable: true, get: () => viewport })
  Object.defineProperty(element, 'clientWidth', { configurable: true, get: () => viewport })
  Object.defineProperty(element, 'scrollHeight', {
    configurable: true,
    get: () => Math.max(viewport, controller.getRenderSnapshot().totalSize),
  })
  Object.defineProperty(element, 'scrollWidth', {
    configurable: true,
    get: () => Math.max(viewport, controller.getRenderSnapshot().totalSize),
  })
  const rows = new Map<string, HTMLElement>()

  function draw(snapshot: VirtualizerRenderSnapshot) {
    const seen = new Set<string>()
    for (const section of snapshot.sections) {
      for (const row of section.rows) {
        seen.add(row.key)
        let node = rows.get(row.key)
        if (!node) {
          node = document.createElement('div')
          node.tabIndex = -1
          node.textContent = `row ${row.index}`
          rows.set(row.key, node)
          element.appendChild(node)
          controller.measureRef(row.key)(node)
        }
        node.dataset.index = String(row.index)
      }
    }
    for (const [key, node] of rows) {
      if (!seen.has(key)) {
        controller.measureRef(key)(null)
        node.remove()
        rows.delete(key)
      }
    }
  }

  const unsubscribe = controller.subscribe(() => draw(controller.getRenderSnapshot()))
  cleanups.push(() => {
    unsubscribe()
    controller.dispose()
  })

  function mount() {
    draw(controller.getRenderSnapshot())
    controller.mount(element)
    controller.sync()
  }

  async function scrollTo(offset: number) {
    element.scrollTop = offset
    element.dispatchEvent(new Event('scroll'))
    await frame()
  }

  function settle() {
    element.dispatchEvent(new Event('scrollend'))
  }

  function rendered() {
    return controller
      .getRenderSnapshot()
      .sections.flatMap((section) => section.rows.filter((row) => !row.retained))
      .map((row) => row.index)
  }

  return { params, controller, element, rows, mount, scrollTo, settle, rendered }
}

describe('VirtualizerController', () => {
  describe('before mount', () => {
    it('renders `initialItemCount` rows from the start, in flow', () => {
      const { controller } = setup()
      const snapshot = controller.getRenderSnapshot()
      expect(snapshot.mounted).toBe(false)
      expect(snapshot.range).toEqual({ start: 0, end: 15 })
      expect(snapshot.windowOffset).toBe(0)
      expect(snapshot.totalSize).toBe(32_000)
    })

    it('renders from `initialIndex`, or the last rows with `anchor="end"`', () => {
      expect(setup({ initialIndex: 500 }).controller.getRenderSnapshot().range).toEqual({
        start: 500,
        end: 515,
      })
      expect(setup({ anchor: 'end' }).controller.getRenderSnapshot().range).toEqual({
        start: 985,
        end: 1000,
      })
    })
  })

  describe('windowing', () => {
    it('covers the viewport plus the overscan after mount', () => {
      const { controller, mount } = setup()
      mount()
      const snapshot = controller.getRenderSnapshot()
      expect(snapshot.mounted).toBe(true)
      expect(snapshot.range.start).toBe(0)
      expect(snapshot.range.end).toBeGreaterThanOrEqual(Math.ceil((256 + 75) / 32))
    })

    it('follows the scroll position and places the window at the range start', async () => {
      const { controller, mount, scrollTo, rendered } = setup()
      mount()
      await scrollTo(16_000)
      const snapshot = controller.getRenderSnapshot()
      expect(snapshot.range.start).toBeLessThanOrEqual(500)
      expect(snapshot.range.end).toBeGreaterThanOrEqual(508)
      expect(rendered()).toEqual(
        Array.from(
          { length: snapshot.range.end - snapshot.range.start },
          (_, index) => snapshot.range.start + index,
        ),
      )
      expect(snapshot.windowOffset).toBe(snapshot.range.start * 32)
    })

    it('keeps the element of a key across a small scroll', async () => {
      const { mount, scrollTo, rows } = setup()
      mount()
      await scrollTo(3200)
      const node = rows.get('105')
      await scrollTo(3232)
      expect(node).toBeDefined()
      expect(rows.get('105')).toBe(node)
    })
  })

  describe('retained rows', () => {
    it('keeps the focused row mounted before the window once scrolled past it', async () => {
      const { controller, mount, scrollTo, rows } = setup()
      mount()
      rows.get('5')!.focus()
      expect(document.activeElement).toBe(rows.get('5'))
      await scrollTo(16_000)
      const snapshot = controller.getRenderSnapshot()
      expect(snapshot.range.start).toBeGreaterThan(5)
      expect(snapshot.retainedBefore).toEqual([5])
      expect(document.activeElement).toBe(rows.get('5'))
      expect(rows.get('5')!.isConnected).toBe(true)
    })

    it('puts a retained row equal to the exclusive end after the window', async () => {
      const { controller, params, mount, scrollTo } = setup()
      mount()
      await scrollTo(16_000)
      const { end } = controller.getRenderSnapshot().range
      params.keepMounted = [end]
      controller.sync()
      const snapshot = controller.getRenderSnapshot()
      expect(snapshot.retainedAfter).toEqual([end])
      expect(snapshot.sections[0].rows.at(-1)).toMatchObject({ index: end, retained: true })
    })

    it('keeps the active row without scrolling to it when `scroll` is false', () => {
      const { controller, params, element, mount } = setup()
      mount()
      params.activeItem = { index: 900, scroll: false }
      controller.sync()
      expect(element.scrollTop).toBe(0)
      expect(controller.getRenderSnapshot().retainedAfter).toEqual([900])
    })

    it('scrolls to a new active row', () => {
      const { controller, params, element, mount } = setup()
      mount()
      params.activeItem = { index: 900 }
      controller.sync()
      expect(element.scrollTop).toBe(900 * 32 + 32 - 256)
      expect(controller.getRenderSnapshot().range.end).toBeGreaterThan(900)
    })

    it('releases the focused row when focus leaves the list', async () => {
      const { controller, mount, scrollTo, rows } = setup()
      const outside = document.createElement('button')
      document.body.appendChild(outside)
      mount()
      rows.get('5')!.focus()
      await scrollTo(16_000)
      outside.focus()
      await Promise.resolve()
      expect(controller.getRenderSnapshot().retainedBefore).toEqual([])
    })
  })

  describe('scrollToIndex', () => {
    it('aligns to the start, center and end, and keeps a visible row with `auto`', () => {
      const { controller, element, mount } = setup()
      mount()
      controller.scrollToIndex(500, { align: 'start' })
      expect(element.scrollTop).toBe(16_000)
      controller.scrollToIndex(500, { align: 'center' })
      expect(element.scrollTop).toBe(16_000 + 16 - 128)
      controller.scrollToIndex(500, { align: 'end' })
      expect(element.scrollTop).toBe(16_000 + 32 - 256)
      controller.scrollToIndex(499, { align: 'auto' })
      expect(element.scrollTop).toBe(16_000 + 32 - 256)
    })

    it('respects `paddingStart` and `paddingEnd`', () => {
      const { controller, element, mount } = setup()
      mount()
      controller.scrollToIndex(500, { align: 'start', paddingStart: 8 })
      expect(element.scrollTop).toBe(16_000 - 8)
    })

    it('waits for the mount', () => {
      const { controller, element, mount } = setup()
      controller.scrollToIndex(300, { align: 'start' })
      mount()
      expect(element.scrollTop).toBe(300 * 32)
    })

    it('reports metrics and the index at an offset', () => {
      const { controller, mount } = setup()
      mount()
      expect(controller.getItemMetrics(10)).toEqual({ offset: 320, size: 32 })
      expect(controller.getItemMetrics(5000)).toBe(null)
      expect(controller.getIndexAtOffset(330)).toBe(10)
    })
  })

  describe('measurement', () => {
    it('corrects the scroll offset when a row above the first visible one grows', async () => {
      const { element, mount, scrollTo, rows, settle } = setup()
      mount()
      await scrollTo(3200)
      settle()
      const above = rows.get('98')!
      FakeResizeObserver.report(new Map([[above, 82]]))
      expect(element.scrollTop).toBe(3250)
    })

    it('does not correct for the first visible row or rows below it', async () => {
      const { element, mount, scrollTo, rows, settle } = setup()
      mount()
      await scrollTo(3200)
      settle()
      FakeResizeObserver.report(
        new Map([
          [rows.get('100')!, 82],
          [rows.get('103')!, 82],
        ]),
      )
      expect(element.scrollTop).toBe(3200)
    })

    it('queues corrections during a touch gesture until it ends', async () => {
      const { element, mount, scrollTo, rows, settle } = setup()
      mount()
      await scrollTo(3200)
      settle()
      element.dispatchEvent(new Event('touchstart'))
      FakeResizeObserver.report(new Map([[rows.get('98')!, 82]]))
      expect(element.scrollTop).toBe(3200)
      element.dispatchEvent(new Event('touchend'))
      settle()
      expect(element.scrollTop).toBe(3250)
    })

    it('replaces the estimate by the average after three measured rows', async () => {
      const { controller, mount, rows } = setup()
      mount()
      FakeResizeObserver.report(
        new Map([
          [rows.get('0')!, 40],
          [rows.get('1')!, 40],
          [rows.get('2')!, 40],
        ]),
      )
      await frame()
      expect(controller.getRenderSnapshot().totalSize).toBe(40_000)
    })

    it('returns and restores a snapshot of the measured sizes', () => {
      const first = setup()
      first.mount()
      FakeResizeObserver.report(new Map([[first.rows.get('0')!, 50]]))
      first.controller.scrollToIndex(100, { align: 'start' })
      const snapshot = first.controller.getSnapshot()
      expect(snapshot.sizes['0']).toBe(50)
      expect(snapshot.offset).toBe(100 * 32 + 18)

      const second = setup({ initialSnapshot: snapshot })
      second.mount()
      expect(second.element.scrollTop).toBe(snapshot.offset)
      expect(second.controller.getItemMetrics(1)).toEqual({ offset: 50, size: 32 })
    })
  })

  describe('anchor="end"', () => {
    it('starts at the end and follows appends only while at the end', () => {
      const { controller, params, element, mount } = setup({ anchor: 'end' })
      mount()
      expect(element.scrollTop).toBe(32_000 - 256)
      params.collection = [...params.collection, 1000, 1001]
      controller.sync()
      expect(element.scrollTop).toBe(32_064 - 256)
      element.scrollTop = 1000
      element.dispatchEvent(new Event('scroll'))
      params.collection = [...params.collection, 1002]
      controller.sync()
      expect(element.scrollTop).toBe(1000)
    })

    describe('when the viewport is resized', () => {
      const resize = (element: HTMLElement, height: number) => {
        Object.defineProperty(element, 'clientHeight', { configurable: true, get: () => height })
        FakeResizeObserver.report(new Map([[element, height]]))
      }

      it('stays at the end', () => {
        const { element, mount } = setup({ anchor: 'end' })
        mount()
        resize(element, 100)
        expect(element.scrollTop).toBe(32_000 - 100)
      })

      it('stays where the reader scrolled to', async () => {
        const { element, mount, scrollTo } = setup({ anchor: 'end' })
        mount()
        await scrollTo(1000)
        resize(element, 100)
        expect(element.scrollTop).toBe(1000)
      })

      it('leaves a list anchored at its start', async () => {
        const { element, mount, scrollTo } = setup()
        mount()
        await scrollTo(32_000 - 256)
        resize(element, 100)
        expect(element.scrollTop).toBe(32_000 - 256)
      })

      it('leaves a disabled list, whose rows are not measured', async () => {
        const { element, mount, scrollTo } = setup({ anchor: 'end', enabled: false })
        mount()
        await scrollTo(32_000 - 256)
        resize(element, 100)
        expect(element.scrollTop).toBe(32_000 - 256)
      })

      it('counts the padding after the rows as the end, and never scrolls back from it', async () => {
        const { element, mount, scrollTo } = setup({ anchor: 'end' })
        mount()
        await scrollTo(32_000 - 256 + 16)
        resize(element, 256)
        expect(element.scrollTop).toBe(32_000 - 256 + 16)
        resize(element, 100)
        expect(element.scrollTop).toBe(32_000 - 100)
      })

      describe.each([{ scroller: 'the window' }, { scroller: 'an outer scroller' }])(
        'with $scroller and content after the list',
        ({ scroller: name }) => {
          const ABOVE = 300
          const END = ABOVE + 32_000 - 256

          const setupOutside = async (top: number, count = 1000) => {
            const isWindow = name === 'the window'
            const outer = document.createElement('div')
            document.body.append(outer)
            let height = 256
            let position = 0
            if (isWindow) {
              vi.spyOn(window, 'innerHeight', 'get').mockImplementation(() => height)
              vi.spyOn(window, 'scrollY', 'get').mockImplementation(() => position)
              vi.spyOn(window, 'scrollTo').mockImplementation(((options: ScrollToOptions) => {
                position = options.top!
              }) as typeof window.scrollTo)
            } else {
              Object.defineProperties(outer, {
                clientHeight: { get: () => height },
                scrollTop: {
                  get: () => position,
                  set: (next: number) => {
                    position = next
                  },
                },
              })
            }
            const { element, mount } = setup({
              anchor: 'end',
              collection: Array.from({ length: count }, (_, index) => index),
              scrollElement: isWindow ? 'window' : outer,
            })
            outer.append(element)
            vi.spyOn(element, 'getBoundingClientRect').mockImplementation(
              () => ({ top: ABOVE - position, left: 0 }) as DOMRect,
            )
            mount()
            position = top
            const target = isWindow ? window : outer
            target.dispatchEvent(new Event('scroll'))
            await frame()
            return {
              position: () => position,
              resizeTo(next: number, moved = 0) {
                height = next
                position += moved
                if (isWindow) window.dispatchEvent(new Event('resize'))
                else FakeResizeObserver.report(new Map([[outer, next]]))
              },
            }
          }

          it.each([
            { reader: 'at the end', top: END, expected: END + 156 },
            { reader: 'above the end', top: END - 50, expected: END - 50 },
            { reader: 'past the end', top: END + 200, expected: END + 200 },
          ])('$reader: goes from $top to $expected', async ({ top, expected }) => {
            const { position, resizeTo } = await setupOutside(top)
            expect(position()).toBe(top)
            resizeTo(100)
            expect(position()).toBe(expected)
          })

          it('leaves a short list that ends above the bottom of the viewport', async () => {
            const { position, resizeTo } = await setupOutside(250, 3)
            resizeTo(100)
            expect(position()).toBe(250)
          })

          it('leaves a reader who scrolls past the end with no event for it yet', async () => {
            const { position, resizeTo } = await setupOutside(END)
            resizeTo(200, 80)
            expect(position()).toBe(END + 80)
          })
        },
      )
    })

    it('leaves the end to a follower', async () => {
      const { controller, params, element, mount, scrollTo } = setup({ anchor: 'end' })
      mount()
      const follower = vi.fn(() => false)
      controller.handle.setFollower(follower)
      params.collection = [...params.collection, 1000]
      controller.sync()
      expect(element.scrollTop).toBe(32_000 - 256)
      await scrollTo(31_700)
      follower.mockReturnValue(true)
      params.collection = [...params.collection, 1001]
      controller.sync()
      expect(element.scrollTop).toBe(32_064 - 256)
      expect(controller.handle.readEnd()).toEqual({
        position: 32_064 - 256,
        target: 32_064 - 256,
        max: 32_064 - 256,
      })
    })

    it('tells its keys before and after a change', async () => {
      const { controller, params, mount } = setup({ anchor: 'end', collection: [1, 2] })
      mount()
      const listener = vi.fn()
      const stop = controller.handle.subscribeKeys(listener)
      params.collection = [1, 2, 3]
      controller.sync()
      expect(listener).toHaveBeenCalledTimes(0)
      await Promise.resolve()
      expect(listener).toHaveBeenCalledWith(['1', '2'], ['1', '2', '3'])
      stop()
      params.collection = [1, 2, 3, 4]
      controller.sync()
      await Promise.resolve()
      expect(listener).toHaveBeenCalledTimes(1)
    })

    it('is seen by a watcher of an element around it, until it unmounts', () => {
      const { controller, element, mount } = setup({ anchor: 'end' })
      const seen: number[] = []
      const stop = watchVirtualizers(document.body, (handles) => seen.push(handles.length))
      const elsewhere: number[] = []
      const stopOther = watchVirtualizers(document.createElement('div'), (handles) =>
        elsewhere.push(handles.length),
      )
      expect(element.isConnected).toBe(true)
      mount()
      controller.unmount()
      expect(seen).toEqual([0, 1, 0])
      expect(elsewhere).toEqual([0])
      stop()
      stopOther()
    })

    it('keeps the first visible row in place on a prepend', async () => {
      const { controller, params, element, mount, scrollTo } = setup({ anchor: 'end' })
      mount()
      await scrollTo(3210)
      params.collection = [
        ...Array.from({ length: 20 }, (_, index) => -index - 1),
        ...params.collection,
      ]
      controller.sync()
      expect(element.scrollTop).toBe(3210 + 20 * 32)
    })
  })

  describe('anchor="start"', () => {
    it('keeps the first visible row in place on a prepend', async () => {
      const { controller, params, element, mount, scrollTo } = setup()
      mount()
      await scrollTo(3210)
      params.collection = [
        ...Array.from({ length: 20 }, (_, index) => -index - 1),
        ...params.collection,
      ]
      controller.sync()
      expect(element.scrollTop).toBe(3210 + 20 * 32)
    })

    it('does not follow an append at the end', async () => {
      const { controller, params, element, mount, scrollTo } = setup()
      mount()
      await scrollTo(32_000 - 256)
      params.collection = [...params.collection, 1000, 1001]
      controller.sync()
      expect(element.scrollTop).toBe(32_000 - 256)
    })
  })

  describe('callbacks', () => {
    it('fires `onEndReached` once per arrival, and again after the collection grows', async () => {
      const onEndReached = vi.fn()
      const { controller, params, mount, scrollTo } = setup({ onEndReached })
      mount()
      expect(onEndReached).toHaveBeenCalledTimes(0)
      await scrollTo(32_000 - 256)
      expect(onEndReached).toHaveBeenCalledTimes(1)
      await scrollTo(32_000 - 255)
      expect(onEndReached).toHaveBeenCalledTimes(1)
      params.collection = [...params.collection, 1000]
      controller.sync()
      await scrollTo(32_032 - 256)
      expect(onEndReached).toHaveBeenCalledTimes(2)
    })

    it('fires `onStartReached` on arrival at the start, not on mount', async () => {
      const onStartReached = vi.fn()
      const { mount, scrollTo } = setup({ onStartReached })
      mount()
      expect(onStartReached).toHaveBeenCalledTimes(0)
      await scrollTo(1000)
      await scrollTo(0)
      expect(onStartReached).toHaveBeenCalledTimes(1)
    })

    it('reports the range once the scroll settles and only when it changed', async () => {
      const onRangeChange = vi.fn()
      const { mount, scrollTo, settle } = setup({ onRangeChange })
      mount()
      await scrollTo(16_000)
      expect(onRangeChange).toHaveBeenCalledTimes(0)
      settle()
      expect(onRangeChange).toHaveBeenCalledTimes(1)
      expect(onRangeChange.mock.calls[0][0].start).toBeLessThanOrEqual(500)
      await scrollTo(16_001)
      settle()
      expect(onRangeChange).toHaveBeenCalledTimes(1)
    })
  })

  describe('layouts', () => {
    it('renders every row in flow when disabled', () => {
      const { controller, mount } = setup({
        enabled: false,
        collection: Array.from({ length: 40 }, (_, index) => index),
      })
      mount()
      const snapshot = controller.getRenderSnapshot()
      expect(snapshot.enabled).toBe(false)
      expect(snapshot.sections[0].rows).toHaveLength(40)
      expect(snapshot.spacerSize).toBe(0)
    })

    it('windows grid rows of `columns` items', () => {
      const { controller, mount } = setup({ layout: 'grid', columns: 3 })
      mount()
      const snapshot = controller.getRenderSnapshot()
      expect(snapshot.sections[0].rows[1]).toMatchObject({ index: 1, items: [3, 4, 5] })
      expect(snapshot.totalSize).toBe(Math.ceil(1000 / 3) * 32)
    })

    it('lays out the first visible group’s header and hides off-window headers of kept rows', async () => {
      const { controller, params, mount, scrollTo } = setup({
        collection: Array.from({ length: 100 }, (_, index) => index),
        groupSizes: [50, 50],
        keepMounted: [2],
      })
      mount()
      await scrollTo(60 * 32)
      const snapshot = controller.getRenderSnapshot()
      expect(snapshot.sections.map((section) => [section.group, section.header])).toEqual([
        [0, 'hidden'],
        [1, 'shown'],
      ])
      expect(snapshot.sections[0].rows).toEqual([
        expect.objectContaining({ index: 2, retained: true }),
      ])
      params.keepMounted = []
      controller.sync()
      expect(controller.getRenderSnapshot().sections).toHaveLength(1)
    })

    it('gives table rows their ref, `aria-rowindex` and the column window', () => {
      const { controller, mount } = setup({
        layout: 'table',
        itemAria: 'row',
        columnCount: 50,
        columnWidth: 100,
      })
      mount()
      const props = controller.getItemProps(3)
      expect(props['aria-rowindex']).toBe(4)
      expect(props['aria-posinset']).toBe(undefined)
      expect(typeof props.ref).toBe('function')
      expect(props.columnStart).toBe(0)
      expect(Object.keys(props)).not.toContain('columnStart')
      expect(props.style['--column-offset']).toBe('0px')
    })

    it('writes `aria-posinset` and `aria-setsize` from the set size', () => {
      const { controller, mount } = setup({ setSize: 5000 })
      mount()
      expect(controller.getItemProps(9)).toMatchObject({
        'data-index': 9,
        'aria-posinset': 10,
        'aria-setsize': 5000,
      })
    })
  })

  describe('groups', () => {
    const keys = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J']
    const grouped = (overrides: Parameters<typeof setup>[0] = {}) =>
      setup({
        collection: Array.from({ length: 100 }, (_, index) => index),
        groupSizes: keys.map(() => 10),
        getGroupKey: (group) => keys[group],
        ...overrides,
      })

    it('reads where each header is, with those that are not mounted', () => {
      const { controller, mount } = grouped()
      expect(controller.handle.readGroups()).toEqual([])
      mount()
      expect(controller.handle.readGroups()).toEqual(
        keys.map((key, group) => ({ key, offset: group * 11 * 32 })),
      )
    })

    it('reads no offset when disabled, and no group in a flat or a horizontal list', () => {
      const disabled = grouped({ enabled: false })
      disabled.mount()
      expect(disabled.controller.handle.readGroups()[1]).toEqual({ key: 'B', offset: undefined })
      expect(disabled.controller.handle.scrollToGroup('B')).toBe(false)
      const flat = setup()
      flat.mount()
      expect(flat.controller.handle.readGroups()).toEqual([])
      const horizontal = grouped({ orientation: 'horizontal' })
      horizontal.mount()
      expect(horizontal.controller.handle.readGroups()).toEqual([])
      expect(horizontal.controller.handle.scrollToGroup('B')).toBe(false)
    })

    it('brings the header of a group under the padding, and refuses an unknown key', () => {
      const { controller, element, mount } = grouped()
      mount()
      expect(controller.handle.scrollToGroup('F', { paddingStart: 20 })).toBe(true)
      expect(element.scrollTop).toBe(5 * 11 * 32 - 20)
      const { sections } = controller.getRenderSnapshot()
      expect(sections.find((section) => section.key.endsWith('F'))?.header).toBe('shown')
      expect(controller.handle.scrollToGroup('Z')).toBe(false)
      expect(element.scrollTop).toBe(5 * 11 * 32 - 20)
    })

    it('stays on the header as the rows before it are measured', () => {
      const { controller, element, rows, mount } = grouped()
      mount()
      controller.handle.scrollToGroup('F')
      const before = Array.from(rows).find(([key]) => key === '49')!
      FakeResizeObserver.report(new Map([[before[1], 72]]))
      expect(element.scrollTop).toBe(5 * 11 * 32 + 40)
    })

    it('gives the wrapper of a group while it is bound, and in a host its first row', () => {
      const { controller, rows, mount } = grouped()
      mount()
      const wrapper = document.createElement('div')
      const unbind = controller.bindGroup(controller.getHeaderKey(0), wrapper)
      expect(controller.handle.getGroupElement('A')).toBe(wrapper)
      const leave = controller.bindHost(createVirtualizerRegistry())
      expect(controller.handle.getGroupElement('A')).toBe(rows.get('0'))
      leave()
      unbind()
      expect(controller.handle.getGroupElement('A')).toBe(null)
    })

    it('knows the groups by their new keys when only the keys change', async () => {
      const { controller, element, params, mount } = grouped()
      mount()
      const listener = vi.fn()
      controller.handle.subscribeKeys(listener)
      params.getGroupKey = (group) => `${keys[group]}2`
      controller.sync()
      await Promise.resolve()
      expect(listener).toHaveBeenCalledTimes(1)
      expect(controller.handle.readGroups()[5].key).toBe('F2')
      expect(controller.handle.scrollToGroup('F')).toBe(false)
      expect(controller.handle.scrollToGroup('F2')).toBe(true)
      expect(element.scrollTop).toBe(5 * 11 * 32)
    })

    it('keeps a focused wrapper mounted after a scroll away, until the focus leaves', async () => {
      const { controller, element, mount, scrollTo } = grouped()
      mount()
      const wrapper = document.createElement('div')
      wrapper.tabIndex = -1
      element.append(wrapper)
      const key = controller.getHeaderKey(0)
      controller.bindGroup(key, wrapper)
      const isKept = () =>
        controller.getRenderSnapshot().sections.some((section) => section.key === key)
      wrapper.focus()
      await scrollTo(9 * 11 * 32)
      expect(isKept()).toBe(true)
      wrapper.blur()
      await Promise.resolve()
      expect(isKept()).toBe(false)
    })

    it('goes back to what was at the start, also after the rows before it grew', async () => {
      const { controller, element, rows, mount, scrollTo } = grouped()
      mount()
      await scrollTo(360)
      const restore = controller.handle.savePosition()
      controller.handle.scrollToGroup('A')
      expect(element.scrollTop).toBe(0)
      FakeResizeObserver.report(new Map([[rows.get('0')!, 52]]))
      restore()
      expect(element.scrollTop).toBe(380)
    })
  })

  describe('host registry', () => {
    it('registers the handle and reports whether an enabled Virtualizer is present', () => {
      const registry = createVirtualizerRegistry()
      const { controller, params, mount } = setup()
      const listener = vi.fn()
      registry.subscribe(listener)
      mount()
      const unbind = controller.bindHost(registry)
      expect(registry.isActive()).toBe(true)
      expect(listener).toHaveBeenCalledTimes(1)
      params.enabled = false
      controller.sync()
      expect(registry.isActive()).toBe(false)
      expect(listener).toHaveBeenCalledTimes(2)
      unbind()
      expect(registry.get()).toBe(null)
    })

    it('warns about a second Virtualizer and ignores it', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      const registry = createVirtualizerRegistry()
      setup().controller.bindHost(registry)
      const second = setup().controller
      second.bindHost(registry)
      expect(registry.get()).not.toBe(second.handle)
      expect(warn).toHaveBeenCalledTimes(1)
    })

    it('scrolls to the highlighted index before calling the app', () => {
      const registry = createVirtualizerRegistry()
      const { controller, element, mount } = setup()
      mount()
      const app = vi.fn()
      expect(withVirtualizerHighlight(registry, app)).toBe(app)
      controller.bindHost(registry)
      withVirtualizerHighlight(registry, app)!(700, { index: 700 })
      expect(element.scrollTop).toBe(700 * 32 + 32 - 256)
      expect(app).toHaveBeenCalledWith(700, { index: 700 })
    })

    it('resets the scroll to the top', async () => {
      const { controller, element, mount, scrollTo } = setup()
      mount()
      await scrollTo(5000)
      controller.handle.resetScroll()
      expect(element.scrollTop).toBe(0)
      expect(controller.handle.getScrollElement()).toBe(element)
    })
  })

  describe('development warnings', () => {
    it('warns once each about object items without keys, `items` in a host and size props', () => {
      const error = vi.spyOn(console, 'error').mockImplementation(() => {})
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      const { controller } = setup({ collection: [{ id: 1 }, { id: 2 }] })
      const check = { inHost: true, itemsGiven: true, heightGiven: false, widthGiven: true }
      controller.checkProps(check)
      controller.checkProps(check)
      expect(error).toHaveBeenCalledTimes(1)
      expect(warn).toHaveBeenCalledTimes(2)
    })

    it('warns about a scroller that grows with its content', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      const { element, mount } = setup()
      Object.defineProperty(element, 'scrollHeight', { configurable: true, get: () => 256 })
      mount()
      expect(warn).toHaveBeenCalledTimes(1)
      expect(warn.mock.calls[0][0]).toContain('grows with its content')
    })
  })
})
