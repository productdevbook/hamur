/**
 * The loading state of a live preview (design: Loading.dc.html). While an example loads:
 *   - on a framework switch, a 2px hairline in the new framework's color sweeps across the top;
 *   - the corner label reads "(Mounting) Vue adapter · 02 / 04", then "Live · Vue" when ready;
 *   - the old example stays at 35% until the sketch appears;
 *   - after SHOW_AFTER ms, the component is sketched as a technical drawing (solid 1px strokes
 *     that draw on) next to three steps that tick only when the real stages finish:
 *       core · dom          the shared packages resolved
 *       <framework> adapter the framework runtime and the example (with its adapter) resolved
 *       mounted             the example rendered
 *   - once shown, the sketch stays MIN_SHOWN ms, then the live example crossfades in (FADE ms).
 * With reduced motion there is no sweep and no drawing: the steps and a plain crossfade.
 */
import { loadExample } from './example-files'
import { preloadRuntime } from './mount'
import { esc, type FrameworkInfo } from './site'

export const SHOW_AFTER = 120
export const MIN_SHOWN = 350
export const FADE = 200
export const SWEEP = 450
const DIM = '0.35'

export type Step = 'core' | 'adapter' | 'mounted'
export type Drawing = 'dialog' | 'switch' | 'generic'

const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches
const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))
export const nextFrame = () =>
  new Promise<void>((resolve) =>
    requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
  )

/** The drawing for a component id. */
export const drawingOf = (id: string): Drawing =>
  id === 'dialog' || id === 'alert-dialog' ? 'dialog' : id === 'switch' ? 'switch' : 'generic'

const INK = '#F2F2EE'
// Shapes in a 520 x 300 box: [tag, attributes, primary]. Primary strokes are ink, the rest grey.
const shapes: Record<Drawing, { parts: string; list: [string, string, boolean?][] }> = {
  dialog: {
    parts: 'Popup · Trigger · Backdrop',
    list: [
      ['rect', 'x="6" y="6" width="508" height="288"'],
      ['rect', 'x="24" y="24" width="112" height="34"'],
      ['rect', 'x="130" y="70" width="260" height="164"', true],
      ['path', 'd="M152 102H300" stroke-width="3"', true],
      ['path', 'd="M152 130H368"'],
      ['path', 'd="M152 146H330"'],
      ['rect', 'x="246" y="190" width="64" height="26"'],
      ['rect', 'x="318" y="190" width="56" height="26"'],
      ['path', 'd="M390 82H450"'],
      ['path', 'd="M136 41H190"'],
    ],
  },
  switch: {
    parts: 'Root · Thumb',
    list: [
      ['rect', 'x="6" y="6" width="508" height="288"'],
      ['rect', 'x="110" y="68" width="300" height="164" rx="82"', true],
      ['circle', 'cx="328" cy="150" r="70"', true],
      ['path', 'd="M110 150H60"'],
      ['path', 'd="M398 150H460"'],
    ],
  },
  generic: {
    parts: 'Root · Parts',
    list: [
      ['rect', 'x="6" y="6" width="508" height="288"'],
      ['rect', 'x="130" y="70" width="260" height="160"', true],
      ['path', 'd="M152 102H300" stroke-width="3"', true],
      ['path', 'd="M152 130H368"'],
      ['path', 'd="M152 146H330"'],
      ['rect', 'x="152" y="186" width="80" height="26"'],
      ['path', 'd="M390 82H450"'],
    ],
  },
}

const sketch = (drawing: Drawing) =>
  `<svg class="loader-sketch" viewBox="0 0 520 300" fill="none" stroke="#5E5E64" stroke-width="1" aria-hidden="true">${shapes[
    drawing
  ].list
    .map(
      ([tag, attrs, primary], i) =>
        `<${tag} class="loader-draw" pathLength="1" ${attrs} ${primary ? `stroke="${INK}"` : ''} style="animation-delay:${i * 80}ms"/>`,
    )
    .join('')}</svg>`

export interface LoaderOptions {
  /** An empty element over the preview (absolute, inset 0). */
  overlay: HTMLElement
  /** The preview's corner label, which the loader writes while it runs and when it is ready. */
  label?: HTMLElement
  framework: FrameworkInfo
  index: number
  total: number
  drawing: Drawing
  /** Run the framework sweep (a framework switch). */
  sweep: boolean
  /** The example on the stage now: dimmed while the new one loads. */
  previous?: HTMLElement | null
  /** Smaller layout for small stages (Compare tiles, the home switch). */
  compact?: boolean
  /** No panel background or grid: the stage's own ground shows (the home hero). */
  bare?: boolean
}

let owners = 0

export class Loader {
  /** The overlay is shared by successive loaders; only its current owner may change it. */
  private readonly owner = String(++owners)
  private shownAt = 0
  private showTimer: ReturnType<typeof setTimeout> | undefined
  private sweepDone: Promise<void> = Promise.resolve()
  private finished = false

  constructor(private readonly options: LoaderOptions) {
    const { overlay, framework, drawing, compact, previous, label } = options
    const fw = esc(framework.label)
    overlay.dataset.owner = this.owner
    delete overlay.dataset.showing
    overlay.classList.remove('loader-out')
    overlay.classList.add('loader-overlay')
    overlay.classList.toggle('loader-bare', Boolean(options.bare))
    overlay.style.setProperty('--fw', framework.color)
    overlay.innerHTML = `
      <div class="loader-panel cols ${compact ? 'loader-compact' : ''}" data-loader-panel hidden>
        <div class="loader-body">
        ${sketch(drawing)}
        <div class="loader-steps">
          <code class="loader-parts">${shapes[drawing].parts}</code>
          ${(['core', 'adapter', 'mounted'] as Step[])
            .map(
              (step) =>
                `<div class="loader-step" data-step="${step}"><code class="loader-mark" data-mark>…</code><code>${
                  step === 'core'
                    ? 'core · dom'
                    : step === 'adapter'
                      ? `${esc(framework.id)} adapter`
                      : 'mounted'
                }</code></div>`,
            )
            .join('')}
        </div>
        </div>
      </div>
      <span class="loader-sweep" data-sweep hidden></span>`
    if (label) {
      label.style.color = framework.color
      label.textContent = `(Mounting) ${fw} adapter · ${String(options.index + 1).padStart(2, '0')} / ${String(options.total).padStart(2, '0')}`
    }
    if (previous) {
      previous.classList.add('xfade')
      previous.style.opacity = DIM
    }
    if (options.sweep && !reducedMotion()) {
      const line = overlay.querySelector<HTMLElement>('[data-sweep]')!
      line.hidden = false
      this.sweepDone = line
        .animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], {
          duration: SWEEP,
          easing: 'cubic-bezier(.7,0,.2,1)',
          fill: 'forwards',
        })
        .finished.then(
          () => undefined,
          () => undefined,
        )
    }
    this.showTimer = setTimeout(() => this.show(), SHOW_AFTER)
  }

  private get owns() {
    return this.options.overlay.dataset.owner === this.owner
  }

  private show() {
    if (this.finished || !this.owns) return
    this.options.overlay.querySelector<HTMLElement>('[data-loader-panel]')!.hidden = false
    this.shownAt = performance.now()
    this.options.overlay.dataset.showing = ''
    // The sketch takes the place of the old example.
    if (this.options.previous) this.options.previous.style.opacity = '0'
  }

  /** Marks a real stage as finished. */
  tick(step: Step) {
    if (!this.owns) return
    const line = this.options.overlay.querySelector<HTMLElement>(`[data-step=${step}]`)
    if (!line) return
    line.dataset.done = ''
    line.querySelector('[data-mark]')!.textContent = '✓'
  }

  /** Resolves when the live example may take the stage: after the sweep and the minimum time. */
  async ready() {
    clearTimeout(this.showTimer)
    this.finished = true
    await this.sweepDone
    if (this.shownAt) await wait(Math.max(0, MIN_SHOWN - (performance.now() - this.shownAt)))
  }

  /** Fades the overlay out and sets the label to "Live · <framework>". */
  async dismiss() {
    const { overlay, label, framework } = this.options
    if (!this.owns) return
    if (label) {
      label.style.color = ''
      label.innerHTML = `<span aria-hidden="true" class="loader-dot" style="background:${framework.color}"></span>Live · ${esc(framework.label)}`
    }
    overlay.classList.add('loader-out')
    await wait(FADE)
    this.clear()
  }

  /** Stops this loader without touching the overlay, which a newer loader now owns. */
  abandon() {
    clearTimeout(this.showTimer)
    this.finished = true
  }

  cancel() {
    clearTimeout(this.showTimer)
    this.finished = true
    this.clear()
  }

  private clear() {
    const { overlay } = this.options
    if (!this.owns) return
    overlay.classList.remove('loader-out')
    delete overlay.dataset.showing
    overlay.replaceChildren()
  }
}

/**
 * Loads an example in the real stages and ticks the loader as each one finishes.
 * Returns the component; the caller mounts it and ticks `mounted`.
 */
export async function loadInStages(framework: FrameworkInfo, file: string, loader: Loader) {
  const shared = Promise.all([import('@hamur/ui-core'), import('@hamur/ui-dom')]).then(() =>
    loader.tick('core'),
  )
  const adapter = Promise.all([preloadRuntime(framework.id), loadExample(framework, file)]).then(
    ([, Component]) => {
      loader.tick('adapter')
      return Component
    },
  )
  const [, Component] = await Promise.all([shared, adapter])
  return Component
}

/**
 * Swaps the live example in: the new host fades in over the old one (FADE ms), and the old one is
 * cleaned up after. Both hosts sit in the same fixed-height stage, so nothing moves.
 */
export async function crossfade(
  next: HTMLElement,
  previous: HTMLElement | null,
  cleanupPrevious?: () => void,
) {
  next.inert = false
  next.classList.add('xfade')
  previous?.classList.add('xfade')
  await nextFrame()
  next.style.opacity = '1'
  if (previous) previous.style.opacity = '0'
  await wait(FADE)
  cleanupPrevious?.()
  previous?.remove()
}

/** Writes to a polite live region (role=status); a short delay makes repeats announce. */
export function announcer(region: HTMLElement) {
  let timer: ReturnType<typeof setTimeout> | undefined
  return (text: string) => {
    clearTimeout(timer)
    region.textContent = ''
    if (text) timer = setTimeout(() => (region.textContent = text), 30)
  }
}
