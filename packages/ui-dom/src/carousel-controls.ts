import { addEventListener } from '@hamur/ui-utils/addEventListener'
import { closest, getTarget } from '@hamur/ui-utils/shadowDom'

/**
 * The part of an Embla carousel's API (`EmblaCarouselType`, embla-carousel 8) the controls use.
 * Typed here so that dom does not depend on Embla; Embla's API is assignable to it.
 */
export type CarouselControlsApi = {
  /** Embla's root node: the viewport whose child is the slide container. */
  rootNode: () => HTMLElement
  canScrollPrev: () => boolean
  canScrollNext: () => boolean
  scrollPrev: () => void
  scrollNext: () => void
  on: (event: 'select' | 'reInit', callback: () => void) => unknown
  off: (event: 'select' | 'reInit', callback: () => void) => unknown
}

export interface CarouselControlsOptions<Api extends CarouselControlsApi = CarouselControlsApi> {
  /**
   * Selector of the carousel's root, the closest ancestor of Embla's root node that matches: it
   * takes the arrow keys and holds the controls.
   */
  root: string
  /** Selector of the controls that scroll to the previous slide. */
  previous: string
  /** Selector of the controls that scroll to the next slide. */
  next: string
  /**
   * Called with Embla's API once the controls are set up: on Embla's first init and again after
   * each `reInit`. The plugin's first instance is the one Embla keeps, so this is that instance's.
   */
  onInit?: ((api: Api) => void) | undefined
}

/**
 * An Embla plugin (Embla's `CreatePluginType` shape: `name`, `options`, `init`, `destroy`).
 * `options` stays empty, so a plugin created on every render compares equal to the first one and
 * a framework binding does not re-initialise the carousel for it.
 */
export type CarouselControlsPlugin<Api extends CarouselControlsApi = CarouselControlsApi> = {
  name: 'carouselControls'
  options: { active?: boolean }
  init: (api: Api) => void
  destroy: () => void
}

/**
 * The previous and next controls and the arrow keys of a carousel on Embla, as an Embla plugin, so
 * that the markup around Embla holds no state or listener of its own:
 *
 * - Each control matched by `previous` or `next` inside the root (and not inside a nested
 *   carousel's root) is disabled while Embla cannot scroll that way (`canScrollPrev()`,
 *   `canScrollNext()`), read again on Embla's `select` and `reInit`. A control with a `disabled`
 *   property (a `<button>`) gets it; another element gets `aria-disabled`.
 * - A click on such a control scrolls Embla to the previous or next snap.
 * - ArrowLeft and ArrowRight pressed anywhere in the root (capture phase) scroll to the previous and
 *   next snap, with the key's default prevented.
 * - `onInit` hands Embla's API out (shadcn's `setApi`) without an effect in the markup.
 *
 * Everything is undone in `destroy`, which Embla calls on its own `destroy` and before `reInit`.
 */
export function carouselControls<Api extends CarouselControlsApi = CarouselControlsApi>(
  options: CarouselControlsOptions<Api>,
): CarouselControlsPlugin<Api> {
  let cleanups: Array<() => void> = []

  return {
    name: 'carouselControls',
    options: {},
    init(api) {
      const viewport = api.rootNode()
      const root = closest(viewport, options.root) ?? viewport

      const ownControls = (selector: string) =>
        Array.from(root.querySelectorAll<HTMLElement>(selector)).filter(
          (control) => closest(control, options.root) === root,
        )

      const ownControl = (target: EventTarget | null, selector: string) => {
        const control = closest(target as Node | null, selector)
        return control !== null && closest(control, options.root) === root
      }

      const sync = () => {
        setDisabled(ownControls(options.previous), !api.canScrollPrev())
        setDisabled(ownControls(options.next), !api.canScrollNext())
      }

      const onClick = (event: MouseEvent) => {
        const target = getTarget(event)
        if (ownControl(target, options.previous)) {
          api.scrollPrev()
        } else if (ownControl(target, options.next)) {
          api.scrollNext()
        }
      }

      const onKeyDown = (event: KeyboardEvent) => {
        if (event.key === 'ArrowLeft') {
          event.preventDefault()
          api.scrollPrev()
        } else if (event.key === 'ArrowRight') {
          event.preventDefault()
          api.scrollNext()
        }
      }

      sync()
      api.on('select', sync)
      api.on('reInit', sync)
      cleanups = [
        () => {
          api.off('select', sync)
          api.off('reInit', sync)
        },
        addEventListener(root, 'click', onClick),
        addEventListener(root, 'keydown', onKeyDown, true),
      ]
      options.onInit?.(api)
    },
    destroy() {
      for (const cleanup of cleanups) {
        cleanup()
      }
      cleanups = []
    },
  }
}

function setDisabled(controls: HTMLElement[], disabled: boolean) {
  for (const control of controls) {
    if ('disabled' in control) {
      const button = control as HTMLButtonElement
      button.disabled = disabled
    } else if (disabled) {
      control.setAttribute('aria-disabled', 'true')
    } else {
      control.removeAttribute('aria-disabled')
    }
  }
}
