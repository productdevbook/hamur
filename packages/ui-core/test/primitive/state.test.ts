import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { loadKernel } from './kernel'

describe('kernel state', () => {
  let k: Awaited<ReturnType<typeof loadKernel>>
  beforeAll(async () => {
    k = await loadKernel()
  })
  afterEach(() => {
    vi.restoreAllMocks()
  })

  const define = () => {
    const { definePrimitive, defineOptions, opt, keyed } = k.kernel
    return definePrimitive({
      name: 'test',
      options: defineOptions({
        checked: opt.boolean({ controlled: true, default: false, reasons: ['none'] }),
        disabled: opt.boolean({ default: false }),
        label: opt.string(),
      }),
      state: () => ({ count: 0, highlighted: keyed<number | undefined>(undefined) }),
      api: (context) => ({
        toggle: (event?: Event) =>
          context.change('checked', !context.state.checked, { reason: 'none', event }),
        bump: () => context.set('count', context.state.count + 1),
        highlight: (key: number | undefined) => context.set('highlighted', key),
        bumpTwice: () => {
          context.set('count', context.state.count + 1)
          context.set('count', context.state.count + 1)
        },
      }),
    })
  }
  const create = (options: Record<string, unknown> = {}) =>
    k.kernel.createInstance(define(), { host: k.testHost.host(), options })

  it('reads an option default, and the option once given', () => {
    const instance = create()
    expect(instance.options.disabled).toBe(false)
    expect(instance.options.label).toBe(undefined)
    instance.update({ disabled: true, label: 'x' })
    expect(instance.options.disabled).toBe(true)
    expect(instance.options.label).toBe('x')
  })

  it('starts an uncontrolled key from its default, then from defaultX', () => {
    expect(create().state.checked).toBe(false)
    expect(create({ defaultChecked: true }).state.checked).toBe(true)
  })

  it('writes an uncontrolled change and calls onXChange with the details', () => {
    const onCheckedChange = vi.fn()
    const instance = create({ onCheckedChange })
    instance.api.toggle()
    expect(instance.state.checked).toBe(true)
    expect(onCheckedChange).toHaveBeenCalledTimes(1)
    const [value, details] = onCheckedChange.mock.calls[0]
    expect(value).toBe(true)
    expect(details.reason).toBe('none')
    expect(details.source).toBe('user')
  })

  it('does not write a controlled key; the prop decides', () => {
    const onCheckedChange = vi.fn()
    const instance = create({ checked: false, onCheckedChange })
    instance.api.toggle()
    expect(onCheckedChange).toHaveBeenCalledWith(true, expect.anything())
    expect(instance.state.checked).toBe(false)
    instance.update({ checked: true, onCheckedChange })
    expect(instance.state.checked).toBe(true)
  })

  it('skips the write when onXChange cancels it', () => {
    const instance = create({ onCheckedChange: (_: boolean, details: any) => details.cancel() })
    expect(instance.api.toggle()).toBe(false)
    expect(instance.state.checked).toBe(false)
  })

  it('warns when a controlled key becomes uncontrolled', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    const instance = create({ checked: true })
    const seen: boolean[] = []
    instance.watch((tracker) => {
      seen.push(instance.view(tracker).state.checked)
    })
    expect(error).not.toHaveBeenCalled()
    instance.update({})
    await Promise.resolve()
    expect(seen).toEqual([true, false])
    expect(error).toHaveBeenCalledTimes(1)
    expect(error.mock.calls[0][0]).toContain(
      'A component is changing the controlled checked state of Test to be uncontrolled.',
    )
  })

  it('notifies a reader of a key once per api call', () => {
    const instance = create()
    const counts: number[] = []
    instance.watch((tracker) => {
      counts.push(instance.view(tracker).state.count)
    })
    instance.api.bumpTwice()
    expect(counts).toEqual([0, 2])
  })

  it('wakes only the readers whose `.is(key)` answer changed', () => {
    const instance = create()
    const runs = [0, 0, 0]
    for (const key of [0, 1, 2]) {
      instance.watch((tracker) => {
        runs[key] += 1
        instance.view(tracker).state.highlighted.is(key)
      })
    }
    instance.api.highlight(1)
    expect(runs).toEqual([1, 2, 1])
    instance.api.highlight(2)
    expect(runs).toEqual([1, 3, 2])
    expect(instance.state.highlighted.is(2)).toBe(true)
    expect(instance.state.highlighted.value).toBe(2)
  })

  it('wakes only the readers whose `.has(key)` answer changed', () => {
    const instance = create()
    const runs = [0, 0, 0]
    for (const key of [0, 1, 2]) {
      instance.watch((tracker) => {
        runs[key] += 1
        instance.view(tracker).state.highlighted.has(key)
      })
    }
    instance.api.highlight(new Set([0, 1]) as never)
    expect(runs).toEqual([2, 2, 1])
    instance.api.highlight(new Set([1, 2]) as never)
    expect(runs).toEqual([3, 2, 2])
  })
})
