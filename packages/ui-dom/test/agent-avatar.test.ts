// @vitest-environment jsdom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { loadKernel } from '../../ui-core/test/primitive/kernel'
import { mount } from './primitive/mount'

async function loadAvatar() {
  const k = await loadKernel()
  const kernel = await import('@hamur/ui-core/primitive/index')
  const module = await import('../src/agent-avatar')
  const live = await import('../src/live-status')
  return { ...k, kernel, ...module, LIVE_REGION_MARKER: live.LIVE_REGION_MARKER }
}

let frames: Map<number, FrameRequestCallback>
let nextFrame: number
let visibility: DocumentVisibilityState
let context: Record<string, ReturnType<typeof vi.fn>> & { fillStyle?: unknown }
let box: { width: number; height: number }

function runFrame(now: number) {
  const pending = [...frames.entries()]
  frames.clear()
  for (const [, callback] of pending) callback(now)
}

const originals = new Map<string, PropertyDescriptor | undefined>()

function stubWindow(name: string, value: unknown) {
  const win = document.defaultView as unknown as Record<string, unknown>
  if (!originals.has(name)) {
    originals.set(name, Object.getOwnPropertyDescriptor(win, name))
  }
  Object.defineProperty(win, name, { configurable: true, writable: true, value })
}

function restoreWindow() {
  const win = document.defaultView as unknown as object
  for (const [name, descriptor] of originals) {
    if (descriptor) Object.defineProperty(win, name, descriptor)
    else delete (win as Record<string, unknown>)[name]
  }
  originals.clear()
}

function stubMatchMedia(reduce: boolean) {
  const listeners = new Set<() => void>()
  const list = {
    matches: reduce,
    addEventListener: (_: string, listener: () => void) => listeners.add(listener),
    removeEventListener: (_: string, listener: () => void) => listeners.delete(listener),
  }
  stubWindow('matchMedia', () => list)
  return {
    listeners,
    set(next: boolean) {
      list.matches = next
      listeners.forEach((listener) => listener())
    },
  }
}

beforeEach(() => {
  frames = new Map()
  nextFrame = 1
  visibility = 'visible'
  box = { width: 120, height: 80 }
  context = {
    setTransform: vi.fn(),
    clearRect: vi.fn(),
    save: vi.fn(),
    restore: vi.fn(),
    translate: vi.fn(),
    rotate: vi.fn(),
    scale: vi.fn(),
    beginPath: vi.fn(),
    moveTo: vi.fn(),
    arcTo: vi.fn(),
    closePath: vi.fn(),
    fill: vi.fn(),
    stroke: vi.fn(),
    arc: vi.fn(),
  }
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(
    () => context as unknown as CanvasRenderingContext2D,
  )
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(
    () => ({ width: box.width, height: box.height }) as DOMRect,
  )
  stubWindow('ResizeObserver', undefined)
  stubWindow('requestAnimationFrame', (callback: FrameRequestCallback) => {
    frames.set(nextFrame, callback)
    return nextFrame++
  })
  stubWindow('cancelAnimationFrame', (id: number) => frames.delete(id))
  stubWindow('devicePixelRatio', 1)
  Object.defineProperty(document, 'visibilityState', {
    configurable: true,
    get: () => visibility,
  })
})

afterEach(() => {
  vi.useRealTimers()
  restoreWindow()
  vi.restoreAllMocks()
  document.body.innerHTML = ''
  delete (document as { visibilityState?: unknown }).visibilityState
})

describe('AgentAvatarLoop', () => {
  let s: Awaited<ReturnType<typeof loadAvatar>>
  beforeAll(async () => {
    s = await loadAvatar()
  })

  const leaving: (() => void)[] = []
  afterEach(() => {
    for (const leave of leaving.splice(0)) leave()
  })
  const join = (
    loop: { subscribe(listener: (seconds: number) => void): () => void },
    listener: (seconds: number) => void,
  ) => {
    const leave = loop.subscribe(listener)
    leaving.push(leave)
    return leave
  }

  it('asks for one animation frame however many listeners there are', () => {
    const loop = new s.AgentAvatarLoop(document)
    const a = vi.fn()
    const b = vi.fn()
    join(loop, a)
    join(loop, b)
    expect(frames.size).toBe(1)
    expect(loop.size).toBe(2)
    runFrame(1000)
    runFrame(1016)
    expect(a).toHaveBeenCalledTimes(2)
    expect(b).toHaveBeenCalledTimes(2)
    expect(frames.size).toBe(1)
  })

  it('passes the seconds since the last frame, at most 0.1', () => {
    const loop = new s.AgentAvatarLoop(document)
    const listener = vi.fn()
    join(loop, listener)
    runFrame(1000)
    runFrame(1050)
    runFrame(3050)
    expect(listener.mock.calls.map(([seconds]) => seconds)).toEqual([0, 0.05, 0.1])
  })

  it('stops while the document is hidden and runs again when it is visible', () => {
    const loop = new s.AgentAvatarLoop(document)
    const listener = vi.fn()
    join(loop, listener)
    expect(loop.running).toBe(true)
    visibility = 'hidden'
    document.dispatchEvent(new Event('visibilitychange'))
    expect(loop.running).toBe(false)
    expect(frames.size).toBe(0)
    visibility = 'visible'
    document.dispatchEvent(new Event('visibilitychange'))
    expect(loop.running).toBe(true)
    expect(frames.size).toBe(1)
    runFrame(5000)
    expect(listener).toHaveBeenCalledTimes(1)
  })

  it('does not start in a hidden document', () => {
    visibility = 'hidden'
    const loop = new s.AgentAvatarLoop(document)
    join(loop, vi.fn())
    expect(loop.running).toBe(false)
    expect(frames.size).toBe(0)
  })

  it('removes its visibilitychange listener when the last listener leaves', () => {
    const add = vi.spyOn(document, 'addEventListener')
    const remove = vi.spyOn(document, 'removeEventListener')
    const loop = new s.AgentAvatarLoop(document)
    const first = join(loop, vi.fn())
    const second = join(loop, vi.fn())
    expect(add.mock.calls.filter(([type]) => type === 'visibilitychange')).toHaveLength(1)
    first()
    expect(remove.mock.calls.filter(([type]) => type === 'visibilitychange')).toHaveLength(0)
    second()
    expect(remove.mock.calls.filter(([type]) => type === 'visibilitychange')).toHaveLength(1)
    expect(loop.running).toBe(false)
    expect(frames.size).toBe(0)
  })

  it('gives the same loop for a document', () => {
    expect(s.getAgentAvatarLoop(document)).toBe(s.getAgentAvatarLoop(document))
    const other = document.implementation.createHTMLDocument('')
    expect(s.getAgentAvatarLoop(other)).not.toBe(s.getAgentAvatarLoop(document))
  })
})

describe('AgentAvatarController', () => {
  let s: Awaited<ReturnType<typeof loadAvatar>>
  beforeAll(async () => {
    s = await loadAvatar()
  })

  const stops: (() => void)[] = []
  afterEach(() => {
    for (const stop of stops.splice(0)) stop()
  })
  const setup = (initial: Partial<ReturnType<typeof defaultParams>> = {}) => {
    const params = { ...defaultParams(), ...initial }
    const canvas = document.createElement('canvas')
    document.body.append(canvas)
    const controller = new s.AgentAvatarController(() => params)
    const stop = controller.attach(canvas)
    stops.push(stop)
    return { params, canvas, controller, stop }
  }
  const defaultParams = () => ({
    state: 'idle',
    motion: 'full' as 'full' | 'calm' | 'still',
    speed: 1,
    seed: 0.5,
    look: { x: 0, y: 0 },
  })

  it('sizes the canvas from its box', () => {
    const { canvas } = setup()
    expect(canvas.width).toBe(120)
    expect(canvas.height).toBe(80)
  })

  it('caps the pixel ratio at 2', () => {
    stubWindow('devicePixelRatio', 3)
    const { canvas } = setup()
    expect(canvas.width).toBe(240)
    expect(canvas.height).toBe(160)
  })

  it('uses a pixel ratio under 2 as it is', () => {
    stubWindow('devicePixelRatio', 1.5)
    const { canvas } = setup()
    expect(canvas.width).toBe(180)
    expect(canvas.height).toBe(120)
  })

  it('paints still once and subscribes to nothing', () => {
    const loop = s.getAgentAvatarLoop(document)
    const { controller } = setup({ motion: 'still' })
    expect(context.clearRect).toHaveBeenCalledTimes(1)
    expect(loop.size).toBe(0)
    expect(frames.size).toBe(0)
    controller.invalidate()
    expect(context.clearRect).toHaveBeenCalledTimes(2)
    expect(loop.size).toBe(0)
  })

  it.each(['full', 'calm'] as const)('follows the shared loop in %s', (motion) => {
    const loop = s.getAgentAvatarLoop(document)
    const { stop } = setup({ motion })
    expect(loop.size).toBe(1)
    const before = context.clearRect.mock.calls.length
    runFrame(1000)
    runFrame(1016)
    expect(context.clearRect.mock.calls.length).toBe(before + 2)
    stop()
    expect(loop.size).toBe(0)
  })

  it('repaints when invalidated after a state change', () => {
    const { params, controller } = setup({ motion: 'still' })
    const before = context.clearRect.mock.calls.length
    params.state = 'error'
    controller.invalidate()
    expect(context.clearRect.mock.calls.length).toBe(before + 1)
  })

  it('leaves the loop when the motion becomes still and joins it again after', () => {
    const loop = s.getAgentAvatarLoop(document)
    const { params, controller } = setup({ motion: 'full' })
    expect(loop.size).toBe(1)
    params.motion = 'still'
    controller.invalidate()
    expect(loop.size).toBe(0)
    params.motion = 'calm'
    controller.invalidate()
    expect(loop.size).toBe(1)
  })

  it('paints nothing in a box with no size', () => {
    box = { width: 0, height: 0 }
    vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(0)
    vi.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(0)
    setup({ motion: 'still' })
    expect(context.clearRect).not.toHaveBeenCalled()
  })

  it('reads the colour from --agent-avatar-color, then from the CSS color', () => {
    const colors: string[] = []
    Object.defineProperty(context, 'fillStyle', {
      configurable: true,
      get: () => colors[colors.length - 1],
      set: (value: string) => {
        colors.push(value)
      },
    })
    const canvas = document.createElement('canvas')
    document.body.append(canvas)
    const style = { color: 'rgb(1, 2, 3)', custom: '' }
    stubWindow('getComputedStyle', () => ({
      color: style.color,
      getPropertyValue: (name: string) => (name === '--agent-avatar-color' ? style.custom : ''),
    }))
    const params = defaultParams()
    params.motion = 'still'
    new s.AgentAvatarController(() => params).attach(canvas)
    expect(colors[0]).toBe('rgb(1, 2, 3)')
    colors.length = 0
    style.custom = '  rgb(9, 8, 7) '
    const second = new s.AgentAvatarController(() => params)
    second.attach(canvas)
    expect(colors[0]).toBe('rgb(9, 8, 7)')
  })
})

describe('agentAvatarPrimitive', () => {
  let s: Awaited<ReturnType<typeof loadAvatar>>
  const unmounts: (() => void)[] = []
  beforeAll(async () => {
    s = await loadAvatar()
  })
  afterEach(() => {
    for (const unmount of unmounts.splice(0)) unmount()
  })

  const current = new WeakMap<object, Record<string, unknown>>()
  const create = (options: Record<string, unknown> = {}) => {
    const all = { state: 'idle', ...options }
    const instance = s.kernel.createInstance(s.agentAvatarPrimitive, {
      host: s.testHost.host(),
      options: all,
    })
    current.set(instance, all)
    return instance
  }
  const change = (instance: ReturnType<typeof create>, patch: Record<string, unknown>) => {
    const all = { ...current.get(instance), ...patch }
    current.set(instance, all)
    instance.update(all as never)
    instance.settle()
  }
  const part = (...args: Parameters<typeof mount>) => {
    const mounted = mount(...args)
    unmounts.push(mounted.unmount)
    return mounted
  }
  const parts = (instance: ReturnType<typeof create>) => ({
    root: part(instance, 'root', { tag: 'div' }).element,
    face: part(instance, 'face', { tag: 'canvas' }).element,
    status: part(instance, 'status', { tag: 'div' }).element,
  })

  it('sets the attributes of the Root', () => {
    stubMatchMedia(false)
    const { root, face } = parts(create({ name: 'Researcher', state: 'thinking' }))
    expect(root.getAttribute('role')).toBe('img')
    expect(root.getAttribute('aria-label')).toBe('Researcher is thinking')
    expect(root.getAttribute('data-state')).toBe('thinking')
    expect(root.getAttribute('data-motion')).toBe('full')
    expect(root.hasAttribute('data-decorative')).toBe(false)
    expect(face.getAttribute('aria-hidden')).toBe('true')
    expect(face.hasAttribute('role')).toBe(false)
  })

  it('names the Root from the labels', () => {
    stubMatchMedia(false)
    const { root } = parts(
      create({ state: 'reviewing', labels: { name: 'Helper', reviewing: '{name} is reviewing' } }),
    )
    expect(root.getAttribute('aria-label')).toBe('Helper is reviewing')
  })

  it('has no role, no name and aria-hidden when decorative, and a hidden status region', () => {
    stubMatchMedia(false)
    const { root, status } = parts(create({ decorative: true, name: 'Researcher' }))
    expect(root.hasAttribute('role')).toBe(false)
    expect(root.hasAttribute('aria-label')).toBe(false)
    expect(root.getAttribute('aria-hidden')).toBe('true')
    expect(root.hasAttribute('data-decorative')).toBe(true)
    expect(status.hasAttribute('role')).toBe(false)
    expect(status.hasAttribute('aria-live')).toBe(false)
    expect(status.getAttribute('aria-hidden')).toBe('true')
    expect(status.hasAttribute('hidden')).toBe(true)
    expect(document.querySelector('[role="status"]')).toBeNull()
  })

  it('makes the status region a polite, atomic live region', () => {
    stubMatchMedia(false)
    const { status } = parts(create())
    expect(status.getAttribute('role')).toBe('status')
    expect(status.getAttribute('aria-live')).toBe('polite')
    expect(status.getAttribute('aria-atomic')).toBe('true')
    expect(status.hasAttribute('hidden')).toBe(false)
    expect(status.textContent).toBe('')
  })

  it('follows the reduced motion setting live in auto', () => {
    const media = stubMatchMedia(false)
    const { root } = parts(create())
    expect(root.getAttribute('data-motion')).toBe('full')
    media.set(true)
    expect(root.getAttribute('data-motion')).toBe('calm')
    media.set(false)
    expect(root.getAttribute('data-motion')).toBe('full')
  })

  it('starts calm when the setting is already on', () => {
    stubMatchMedia(true)
    expect(parts(create()).root.getAttribute('data-motion')).toBe('calm')
  })

  it('ignores the setting for an explicit motion, and speed 0 is still', () => {
    const media = stubMatchMedia(true)
    const explicit = parts(create({ motion: 'full' })).root
    expect(explicit.getAttribute('data-motion')).toBe('full')
    media.set(false)
    expect(explicit.getAttribute('data-motion')).toBe('full')
    document.body.innerHTML = ''
    expect(parts(create({ speed: 0 })).root.getAttribute('data-motion')).toBe('still')
  })

  it('stops listening to the media query when the Root is unbound', () => {
    const media = stubMatchMedia(false)
    const instance = create()
    const mounted = part(instance, 'root', { tag: 'div' })
    expect(media.listeners.size).toBe(1)
    mounted.unmount()
    expect(media.listeners.size).toBe(0)
  })

  it('draws on the Face and repaints on a change of state', () => {
    stubMatchMedia(false)
    const instance = create({ motion: 'still' })
    parts(instance)
    const before = context.clearRect.mock.calls.length
    expect(before).toBeGreaterThan(0)
    change(instance, { state: 'error' })
    expect(context.clearRect.mock.calls.length).toBeGreaterThan(before)
  })

  describe('announcements', () => {
    beforeEach(() => {
      vi.useFakeTimers()
      stubMatchMedia(false)
    })

    const setup = (options: Record<string, unknown> = {}) => {
      const instance = create(options)
      const { status } = parts(instance)
      return { instance, status }
    }

    it('says nothing for the first state', () => {
      const { status } = setup({ state: 'thinking' })
      vi.advanceTimersByTime(5000)
      expect(status.textContent).toBe('')
    })

    it('says a new state once it has held for the delay', () => {
      const { instance, status } = setup({ name: 'Ada' })
      change(instance, { state: 'thinking' })
      vi.advanceTimersByTime(999)
      expect(status.textContent).toBe('')
      vi.advanceTimersByTime(1)
      expect(status.textContent).toBe('Ada is thinking')
    })

    it('uses announceDelay', () => {
      const { instance, status } = setup({ announceDelay: 200 })
      change(instance, { state: 'working' })
      vi.advanceTimersByTime(199)
      expect(status.textContent).toBe('')
      vi.advanceTimersByTime(1)
      expect(status.textContent).toBe('Agent is working')
    })

    it('says nothing for a change and its undo inside the delay', () => {
      const { instance, status } = setup()
      change(instance, { state: 'thinking' })
      vi.advanceTimersByTime(1000)
      expect(status.textContent).toBe('Agent is thinking')
      status.textContent = ''
      change(instance, { state: 'working' })
      vi.advanceTimersByTime(400)
      change(instance, { state: 'thinking' })
      vi.advanceTimersByTime(5000)
      expect(status.textContent).toBe('')
    })

    it.each([
      { state: 'done', text: 'Agent is done' },
      { state: 'error', text: 'Agent had an error' },
    ])('says $state at once', ({ state, text }) => {
      const { instance, status } = setup({ state: 'working' })
      change(instance, { state })
      expect(status.textContent).toBe(text)
    })

    it('says nothing when announce is false', () => {
      const { instance, status } = setup({ announce: false })
      change(instance, { state: 'error' })
      vi.advanceTimersByTime(5000)
      expect(status.textContent).toBe('')
    })

    it('says nothing when decorative', () => {
      const { instance, status } = setup({ decorative: true })
      change(instance, { state: 'error' })
      vi.advanceTimersByTime(5000)
      expect(status.textContent).toBe('')
    })

    it('writes the same text twice with the marker', () => {
      const { instance, status } = setup({ labels: { error: 'Finished', done: 'Finished' } })
      change(instance, { state: 'error' })
      expect(status.textContent).toBe('Finished')
      change(instance, { state: 'done' })
      expect(status.textContent).toBe(`Finished${s.LIVE_REGION_MARKER}`)
    })
  })
})
