import {
  AGENT_AVATAR_ANNOUNCE_DELAY,
  AGENT_AVATAR_COLUMNS,
  AGENT_AVATAR_MAX_FRAME_SECONDS,
  AGENT_AVATAR_ROWS,
  createAgentAvatarAnnouncer,
  getAgentAvatarFrame,
  getAgentAvatarName,
  getAgentAvatarPose,
  getAgentAvatarSeed,
  hasAgentAvatarLabel,
  resolveAgentAvatarLook,
  resolveAgentAvatarMotion,
  resolveAgentAvatarSeed,
  resolveAgentAvatarSpeed,
  stepAgentAvatarAnnouncer,
} from '@hamur/ui-core'
import type {
  AgentAvatarLabelOverrides,
  AgentAvatarLook,
  AgentAvatarPartState,
  AgentAvatarPose,
  AgentAvatarResolvedMotion,
} from '@hamur/ui-core'
import { definePrimitive, defineOptions, opt } from '@hamur/ui-core/primitive/index'
import type { ResolvedOptions } from '@hamur/ui-core/primitive/index'
import { styleToString } from '@hamur/ui-core/props'
import { ownerDocument, ownerWindow } from '@hamur/ui-utils/owner'
import { visuallyHidden } from '@hamur/ui-utils/visuallyHidden'
import { warn } from '@hamur/ui-utils/warn'
import { LiveStatus } from './live-status'
import { createMediaQuerySource } from './media-query'
import type { PartTree } from '@hamur/ui-core/primitive/index'

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)'
const COLOR_PROPERTY = '--agent-avatar-color'
const COLOR_REFRESH_FRAMES = 30
const MAX_PIXEL_RATIO = 2

/**
 * The animation frame every avatar of one document shares: it runs while an avatar is subscribed
 * and the document is visible, hands each listener the seconds since the last frame (at most
 * `AGENT_AVATAR_MAX_FRAME_SECONDS`), and removes its listener when the last one leaves.
 */
export class AgentAvatarLoop {
  private readonly listeners = new Set<(seconds: number) => void>()
  private frame = 0
  private last = -1

  constructor(private readonly doc: Document) {}

  get size() {
    return this.listeners.size
  }

  get running() {
    return this.frame !== 0
  }

  subscribe(listener: (seconds: number) => void) {
    this.listeners.add(listener)
    if (this.listeners.size === 1) {
      this.doc.addEventListener('visibilitychange', this.handleVisibility)
      this.start()
    }
    return () => {
      if (!this.listeners.delete(listener) || this.listeners.size > 0) {
        return
      }
      this.doc.removeEventListener('visibilitychange', this.handleVisibility)
      this.stop()
    }
  }

  private start() {
    const win = this.doc.defaultView
    if (!win || this.frame !== 0 || this.doc.visibilityState === 'hidden') {
      return
    }
    this.last = -1
    this.frame = win.requestAnimationFrame(this.tick)
  }

  private stop() {
    if (this.frame !== 0) {
      this.doc.defaultView?.cancelAnimationFrame(this.frame)
      this.frame = 0
    }
  }

  private readonly tick = (now: number) => {
    this.frame = 0
    const seconds =
      this.last < 0 ? 0 : Math.min((now - this.last) / 1000, AGENT_AVATAR_MAX_FRAME_SECONDS)
    this.last = now
    for (const listener of Array.from(this.listeners)) {
      listener(seconds)
    }
    if (this.listeners.size > 0 && this.doc.visibilityState !== 'hidden') {
      this.frame = this.doc.defaultView!.requestAnimationFrame(this.tick)
    }
  }

  private readonly handleVisibility = () => {
    if (this.doc.visibilityState === 'hidden') {
      this.stop()
    } else {
      this.start()
    }
  }
}

const loops = new WeakMap<Document, AgentAvatarLoop>()

/** The loop of `doc`, made on first use. */
export function getAgentAvatarLoop(doc: Document) {
  let loop = loops.get(doc)
  if (!loop) {
    loop = new AgentAvatarLoop(doc)
    loops.set(doc, loop)
  }
  return loop
}

function roundedRect(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
) {
  context.beginPath()
  context.moveTo(x + radius, y)
  context.arcTo(x + width, y, x + width, y + height, radius)
  context.arcTo(x + width, y + height, x, y + height, radius)
  context.arcTo(x, y + height, x, y, radius)
  context.arcTo(x, y, x + width, y, radius)
  context.closePath()
}

/**
 * Draws the head and the dots of `frame` in a `width` by `height` box (CSS pixels), on a square
 * of its shorter side, moved by `pose`. Everything is in `color`; the dots differ by alpha and size.
 */
export function drawAgentAvatar(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  frame: readonly number[],
  pose: AgentAvatarPose,
  color: string,
) {
  const side = Math.min(width, height)
  context.save()
  context.translate(width / 2 + pose.x * side, height / 2 + pose.y * side)
  context.rotate(pose.rotate)
  context.scale(pose.scale, pose.scale)
  context.fillStyle = color
  context.strokeStyle = color
  context.lineWidth = side * 0.04
  const headWidth = side * 0.9
  const headHeight = side * 0.74
  roundedRect(context, -headWidth / 2, -headHeight / 2, headWidth, headHeight, side * 0.2)
  context.globalAlpha = 0.07
  context.fill()
  context.globalAlpha = 0.9
  context.stroke()
  const cell = side * 0.05
  const left = (-AGENT_AVATAR_COLUMNS * cell) / 2
  const top = (-AGENT_AVATAR_ROWS * cell) / 2
  for (let row = 0; row < AGENT_AVATAR_ROWS; row++) {
    for (let column = 0; column < AGENT_AVATAR_COLUMNS; column++) {
      const level = frame[row * AGENT_AVATAR_COLUMNS + column] ?? 0
      context.globalAlpha = 0.1 + 0.9 * level
      context.beginPath()
      context.arc(
        left + (column + 0.5) * cell,
        top + (row + 0.5) * cell,
        cell * (0.14 + 0.26 * level),
        0,
        Math.PI * 2,
      )
      context.fill()
    }
  }
  context.restore()
}

export interface AgentAvatarControllerParams {
  state: string
  motion: AgentAvatarResolvedMotion
  speed: number
  seed: number
  look: AgentAvatarLook
}

/**
 * The canvas of an avatar: sizes it from its CSS box (the pixel ratio capped at 2) with a
 * `ResizeObserver`, reads its colour from `--agent-avatar-color` or the CSS `color`, and paints
 * `getAgentAvatarFrame`. In `full` and `calm` it follows the document's shared loop; in `still` it
 * paints on a change only. `invalidate()` reads the params again.
 */
export class AgentAvatarController {
  private canvas: HTMLCanvasElement | null = null
  private context: CanvasRenderingContext2D | null = null
  private observer: ResizeObserver | null = null
  private unsubscribe: (() => void) | null = null
  private width = 0
  private height = 0
  private ratio = 1
  private color = 'currentColor'
  private time = 0
  private elapsed = 0
  private frames = 0
  private state: string | null = null

  constructor(private readonly getParams: () => AgentAvatarControllerParams) {}

  /** Starts drawing on `canvas`; returns the stop. */
  attach(canvas: HTMLCanvasElement) {
    this.canvas = canvas
    this.context = canvas.getContext('2d')
    this.measure()
    const Observer = ownerWindow(canvas).ResizeObserver
    if (typeof Observer === 'function') {
      const observer = new Observer(() => {
        this.measure()
        this.paint()
      })
      this.observer = observer
      observer.observe(canvas)
    }
    this.invalidate()
    return () => {
      this.observer?.disconnect()
      this.observer = null
      this.unsubscribe?.()
      this.unsubscribe = null
      this.canvas = null
      this.context = null
    }
  }

  /** Reads the params again: the loop follows the motion, and the canvas is painted. */
  invalidate() {
    const canvas = this.canvas
    if (!canvas) {
      return
    }
    const params = this.getParams()
    if (params.state !== this.state) {
      this.state = params.state
      this.elapsed = 0
    }
    this.readColor()
    if (params.motion === 'still') {
      this.unsubscribe?.()
      this.unsubscribe = null
    } else if (!this.unsubscribe) {
      this.unsubscribe = getAgentAvatarLoop(ownerDocument(canvas)).subscribe(this.advance)
    }
    this.paint()
  }

  private readonly advance = (seconds: number) => {
    const { speed } = this.getParams()
    this.time += seconds * speed
    this.elapsed += seconds * speed
    this.frames += 1
    if (this.frames % COLOR_REFRESH_FRAMES === 0) {
      this.readColor()
    }
    this.paint()
  }

  private measure() {
    const canvas = this.canvas
    if (!canvas) {
      return
    }
    const rect = canvas.getBoundingClientRect()
    this.width = rect.width || canvas.clientWidth
    this.height = rect.height || canvas.clientHeight
    this.ratio = Math.min(ownerWindow(canvas).devicePixelRatio || 1, MAX_PIXEL_RATIO)
    const pixelWidth = Math.round(this.width * this.ratio)
    const pixelHeight = Math.round(this.height * this.ratio)
    if (canvas.width !== pixelWidth) {
      canvas.width = pixelWidth
    }
    if (canvas.height !== pixelHeight) {
      canvas.height = pixelHeight
    }
  }

  private readColor() {
    const canvas = this.canvas
    if (!canvas) {
      return
    }
    const style = ownerWindow(canvas).getComputedStyle(canvas)
    this.color = style.getPropertyValue(COLOR_PROPERTY).trim() || style.color || 'currentColor'
  }

  private paint() {
    const context = this.context
    if (!context || this.width === 0 || this.height === 0) {
      return
    }
    const params = this.getParams()
    const input = {
      time: this.time,
      elapsed: this.elapsed,
      seed: params.seed,
      look: params.look,
      motion: params.motion,
    }
    context.setTransform(this.ratio, 0, 0, this.ratio, 0, 0)
    context.clearRect(0, 0, this.width, this.height)
    drawAgentAvatar(
      context,
      this.width,
      this.height,
      getAgentAvatarFrame(params.state, input),
      getAgentAvatarPose(params.state, input),
      this.color,
    )
  }
}

const statusRegionStyle = /* @__PURE__ */ styleToString(visuallyHidden as Record<string, unknown>)

const faceStyle = 'display:block;width:100%;height:100%;aspect-ratio:1/1'

const agentAvatarOptions = /* @__PURE__ */ defineOptions({
  state: /* @__PURE__ */ opt.string({
    required: true,
    doc: 'What the agent is doing: `idle`, `listening`, `thinking`, `working`, `speaking`, `done`,\n`error` or `asleep`. A state of your own draws the face of `idle` and takes its name from\n`labels`.',
  }),
  name: /* @__PURE__ */ opt.string({
    doc: "The agent's name, said in the accessible name and the announcements. Defaults to\n`labels.name`, `Agent`.",
  }),
  labels: /* @__PURE__ */ opt.value<AgentAvatarLabelOverrides>({
    doc: 'The texts, in English by default: one per state, with `{name}` for the name, and `name`.\nA key that is not a state names a state of your own.',
  }),
  motion: /* @__PURE__ */ opt.enum(['auto', 'full', 'calm', 'still'], {
    default: 'auto',
    doc: "`auto` follows the person's reduced motion setting live, `calm` when it is set; `full` moves\nas designed, `calm` is slower and keeps the face without the hops, tilts and shakes, `still`\ndraws one frame per state.",
  }),
  speed: /* @__PURE__ */ opt.number({
    default: 1,
    doc: 'Multiplies the pace of the animation, 0 to 4; `0` is `still`.',
  }),
  seed: /* @__PURE__ */ opt.number({
    doc: 'From 0 to 1: moves the blinks and the phases, so a row of avatars does not move together.\nEach avatar has its own by default.',
  }),
  look: /* @__PURE__ */ opt.value<Partial<AgentAvatarLook>>({
    doc: 'Where the eyes look, `x` and `y` from -1 to 1. The component adds no listener: wire it to a\npointer, a caret or anything else.',
  }),
  announce: /* @__PURE__ */ opt.boolean({
    default: true,
    doc: 'Whether a state that holds is said in the status region. Turn it off when the page already\nprints the state.',
  }),
  announceDelay: /* @__PURE__ */ opt.number({
    default: AGENT_AVATAR_ANNOUNCE_DELAY,
    doc: 'The milliseconds a state must hold before it is said; `done` and `error` are said at once.',
  }),
  decorative: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the face only decorates a state the page says in text: no role, no name, no\nstatus region.',
  }),
})

type AgentAvatarOptions = ResolvedOptions<typeof agentAvatarOptions>

export interface AgentAvatarView {
  readonly reduced: boolean
}

const motionOf = (state: AgentAvatarView, options: AgentAvatarOptions) =>
  resolveAgentAvatarMotion({
    motion: options.motion,
    reducedMotion: state.reduced,
    speed: options.speed,
  })

const nameOf = (options: AgentAvatarOptions) =>
  getAgentAvatarName({ state: options.state, name: options.name, labels: options.labels })

const partState = (state: AgentAvatarView, options: AgentAvatarOptions): AgentAvatarPartState => ({
  state: options.state,
  motion: motionOf(state, options),
  decorative: options.decorative,
})

const stateAttrs = {
  'data-state': (_: AgentAvatarView, options: AgentAvatarOptions) => options.state,
  'data-motion': (state: AgentAvatarView, options: AgentAvatarOptions) => motionOf(state, options),
}

export interface AgentAvatarApi {
  /** The Root's element (its `bind`): follows the reduced motion setting; returns the stop. */
  attachRoot(element: Element): () => void
  /** The Face's canvas (its `bind`): draws on it; returns the stop. */
  attachFace(element: HTMLElement): () => void
  /** The status region's element (its `bind`): says the states that hold; returns the stop. */
  attachStatus(element: HTMLElement): () => void
}

let created = 0

/**
 * AgentAvatar as a primitive: the Root is an `img` named by the agent's name and the state's text
 * (`getAgentAvatarName`), carrying `data-state` and the resolved `data-motion` (`auto` follows
 * `prefers-reduced-motion` through a `change` listener); the Face is an `aria-hidden` canvas drawn
 * by `AgentAvatarController` on the document's shared loop; the Status is the polite region that
 * says a state once it holds (`stepAgentAvatarAnnouncer`), hidden and with no role when `decorative`. The renderer
 * renders the Status as the Root's last child.
 */
export const agentAvatarPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'agent-avatar',
  options: agentAvatarOptions,
  state: () => ({ reduced: false }),
  api: (context): AgentAvatarApi => {
    const { instance } = context
    const options = () => context.options as AgentAvatarOptions
    const fallbackSeed = getAgentAvatarSeed(created++)
    const params = (): AgentAvatarControllerParams => ({
      state: options().state,
      motion: motionOf(context.state, options()),
      speed: resolveAgentAvatarSpeed(options().speed),
      seed: resolveAgentAvatarSeed(options().seed, fallbackSeed),
      look: resolveAgentAvatarLook(options().look),
    })
    return {
      attachRoot(element) {
        const win = ownerWindow(element)
        const source = createMediaQuerySource(REDUCED_MOTION_QUERY, {
          matchMedia: typeof win.matchMedia === 'function' ? win.matchMedia.bind(win) : undefined,
        })
        const read = () => context.set('reduced', source.getSnapshot())
        read()
        const stop = source.subscribe(read)
        const unwatch =
          process.env.NODE_ENV === 'production'
            ? () => {}
            : instance.watch((tracker) => {
                const { options: view } = instance.view(tracker)
                const { state, labels } = view as AgentAvatarOptions
                if (!hasAgentAvatarLabel(state, labels)) {
                  warn(
                    `AgentAvatar has the state "${state}", which is none of idle, listening, ` +
                      'thinking, working, speaking, done, error and asleep, and no `labels` ' +
                      `entry of that name. Add \`labels={{ ${state}: '{name} is ...' }}\` so that ` +
                      'its accessible name says what the agent is doing.',
                  )
                }
              })
        return () => {
          stop()
          unwatch()
        }
      },
      attachFace(element) {
        const own = element.localName === 'canvas'
        const canvas = (
          own ? element : element.ownerDocument.createElement('canvas')
        ) as HTMLCanvasElement
        if (!own) {
          canvas.style.cssText = faceStyle
          element.append(canvas)
        }
        const controller = new AgentAvatarController(params)
        const stopDrawing = controller.attach(canvas)
        const unwatch = instance.watch((tracker) => {
          const view = instance.view(tracker)
          void view.options.state
          void view.options.motion
          void view.options.speed
          void view.options.seed
          void view.options.look
          void view.state.reduced
          controller.invalidate()
        })
        return () => {
          unwatch()
          stopDrawing()
          if (!own) canvas.remove()
        }
      },
      attachStatus(element) {
        const status = new LiveStatus()
        status.setStatusElement(element)
        let announcer = createAgentAvatarAnnouncer(options().state)
        let cancel: (() => void) | null = null
        const step = () => {
          cancel?.()
          cancel = null
          const current = options()
          const result = stepAgentAvatarAnnouncer(announcer, {
            state: current.state,
            now: Date.now(),
            announce: current.announce && !current.decorative,
            delay: current.announceDelay,
          })
          announcer = result.announcer
          if (result.say !== null) {
            status.announce(
              getAgentAvatarName({
                state: result.say,
                name: current.name,
                labels: current.labels,
              }),
            )
          }
          if (result.wakeAt !== null) {
            cancel = context.timeout(step, Math.max(0, result.wakeAt - Date.now()))
          }
        }
        const unwatch = instance.watch((tracker) => {
          const view = instance.view(tracker).options
          void view.state
          void view.announce
          void view.announceDelay
          void view.decorative
          step()
        })
        return () => {
          unwatch()
          cancel?.()
          cancel = null
          status.setStatusElement(null)
        }
      },
    }
  },
  slots: (slot) => ({
    root: slot({
      props: {
        'aria-label': /* @__PURE__ */ opt.string({ internal: true }),
        'aria-labelledby': /* @__PURE__ */ opt.string({ internal: true }),
      },
      attrs: {
        role: (_, options) => (options.decorative ? undefined : 'img'),
        'aria-label': (_, options, props) =>
          options.decorative
            ? undefined
            : (props['aria-label'] ?? (props['aria-labelledby'] ? undefined : nameOf(options))),
        'aria-labelledby': (_, options, props) =>
          options.decorative ? undefined : props['aria-labelledby'],
        'aria-hidden': (_, options) => (options.decorative ? 'true' : undefined),
        'data-decorative': (_, options) => (options.decorative ? '' : undefined),
        ...stateAttrs,
      },
      bind: (el, part) => part.api.attachRoot(el),
      state: partState,
    }),
    face: slot({
      attrs: { 'aria-hidden': 'true', style: faceStyle, ...stateAttrs },
      bind: (el, part) => part.api.attachFace(el as HTMLElement),
      state: partState,
    }),
    status: slot({
      attrs: {
        role: (_, options) => (options.decorative ? undefined : 'status'),
        'aria-live': (_, options) => (options.decorative ? undefined : 'polite'),
        'aria-atomic': (_, options) => (options.decorative ? undefined : 'true'),
        'aria-hidden': (_, options) => (options.decorative ? 'true' : undefined),
        hidden: (_, options) => (options.decorative ? '' : undefined),
        style: statusRegionStyle,
      },
      bind: (el, part) => part.api.attachStatus(el as HTMLElement),
      state: partState,
    }),
  }),
})

/** The element each part renders as (`scripts/ui/gen-parts.ts`). */
export const agentAvatarTags = {
  root: 'div',
  face: 'canvas',
  status: 'div',
} as const

const ATTRIBUTES = {
  'data-state': 'The state as given.',
  'data-motion': 'The motion in use: `full`, `calm` or `still`.',
}

/** The text of the docs data (`scripts/ui/docs/primitive.ts`): what the descriptors cannot hold. */
export const agentAvatarDocs = {
  component: 'AgentAvatar',
  source: 'packages/ui-dom/src/agent-avatar.ts',
  parts: {
    Face: {
      slot: 'face',
      export: 'AgentAvatarFace',
      description:
        'The canvas the face is drawn on, hidden from assistive technology. CSS sizes it, and its\ncolour is `--agent-avatar-color` or the CSS `color`. Optional: anything else in the Root can\nread `data-state` and `data-motion`.\nRenders a `<canvas>` element.',
      attributes: ATTRIBUTES,
      cssVariables: {
        '--agent-avatar-color': {
          description: 'The colour of the face. Without it the face takes the CSS `color`.',
          type: 'string',
        },
      },
    },
    Root: {
      slot: 'root',
      export: 'AgentAvatarRoot',
      description:
        'Groups all parts of the avatar: an `img` named by the agent and its state, with a polite\nstatus region as its last child. Renders a `<div>` element.',
      options: true,
      props: {
        state: { type: 'AgentAvatarState | (string & {})' },
        labels: { type: 'AgentAvatarLabelOverrides' },
        look: { type: 'Partial<AgentAvatarLook>' },
      },
      attributes: {
        ...ATTRIBUTES,
        'data-decorative': 'Present when the avatar only decorates.',
      },
      accepted: ['aria-label', 'aria-labelledby'],
    },
  },
}

/** The values the server HTML state space renders (`scripts/ui/ssr-html/ssr-html-derive.ts`). */
export const agentAvatarSamples = {
  state: ['idle', 'thinking', 'error'],
  name: [undefined, 'Researcher'],
  labels: [undefined, { thinking: '{name} is reading' }],
  speed: [undefined, 0],
  seed: [undefined, 0.5],
  look: [undefined, { x: 0.5, y: -0.5 }],
  announceDelay: [undefined, 0],
}

export const agentAvatarTree: PartTree = {
  component: 'AgentAvatar',
  root: {
    part: 'Root',
    options: true,
    children: [{ part: 'Face' }],
  },
}
