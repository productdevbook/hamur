import {
  DestroyRef,
  ElementRef,
  InjectionToken,
  computed,
  effect,
  inject,
  numberAttribute,
  signal,
  untracked,
} from '@angular/core'
import type { Provider } from '@angular/core'
import type {
  SplitterOrientation,
  SplitterPrimaryPanel,
  SplitterResizeBehavior,
  SplitterSize,
  SplitterValue,
} from '@hamur/ui-core'
import { getSplitterFallbackShare, splitterPrimitive } from '@hamur/ui-dom/splitter'
import type { SplitterApi } from '@hamur/ui-dom/splitter'
import { injectDirection } from '../internals/direction'
import { createBaseUiId } from '../internals/ids'
import { useObservedAttribute } from '../internals/labelableHooks'
import { injectRoot, instanceOf } from '../internals/primitive'
import type { PartHooks } from '../internals/primitive'

const numberOr = (fallback: number) => (value: unknown) =>
  value === undefined || value === null || value === '' ? fallback : numberAttribute(value)

export const toStep = numberOr(1)
export const toLargeStep = numberOr(10)
export const toOrientation = (value: SplitterOrientation | undefined) => value ?? 'horizontal'
export const toResizeBehavior = (value: SplitterResizeBehavior | undefined) =>
  value ?? 'preserve-relative-size'
export const toPrimaryPanel = (value: SplitterPrimaryPanel | undefined) => value ?? 'before'
export const toSize = (value: SplitterSize | '' | null | undefined) =>
  value === '' || value === null ? undefined : value

/** What a Panel gives the Root to size the Panels before the first layout. */
interface PanelEntry {
  value(): string | undefined
  defaultSize(): SplitterSize | undefined
}

/**
 * The Panels the Root renders. A Panel is added in its constructor, without writing a signal (a
 * view may be in its creation pass), so the first read has every Panel of a static template; a
 * Panel added later raises the version from its first effect.
 */
function createPanels() {
  const entries: PanelEntry[] = []
  const version = signal(0)
  return {
    list: computed(() => (version(), [...entries])),
    add(entry: PanelEntry) {
      entries.push(entry)
      return () => {
        entries.splice(entries.indexOf(entry), 1)
        version.update((count) => count + 1)
      }
    },
    touch: () => version.update((count) => count + 1),
  }
}

type Panels = ReturnType<typeof createPanels>

const SPLITTER_PANELS = new InjectionToken<Panels>('BaseUiSplitterPanels')

export const provideSplitterPanels: Provider = {
  provide: SPLITTER_PANELS,
  useFactory: createPanels,
}

const apiOf = (root: ReturnType<typeof injectRoot>) =>
  instanceOf(root).api as unknown as SplitterApi

/** The direction, and the share of the space the Panels without a size get before it is measured. */
export function injectSplitterRoot(owner: {
  value(): SplitterValue | undefined
  defaultValue(): SplitterValue | undefined
}): PartHooks {
  const root = injectRoot(splitterPrimitive)
  const direction = injectDirection()
  const panels = inject(SPLITTER_PANELS)
  const fallbackShare = computed(() =>
    getSplitterFallbackShare(
      panels.list().map((entry) => ({ value: entry.value(), defaultSize: entry.defaultSize() })),
      owner.value(),
      owner.defaultValue(),
    ),
  )
  return {
    root,
    late: true,
    options: () => ({ fallbackShare: fallbackShare() }),
    props() {
      const rtl = direction() === 'rtl'
      untracked(() => apiOf(root).setRtl(rtl))
      return {}
    },
  }
}

/** A Panel is keyed by its `value`, named by the template's `aria-label` and has an `id`. */
export function injectSplitterPanel(owner: {
  value(): string | undefined
  defaultSize(): SplitterSize | undefined
}): PartHooks {
  injectRoot(splitterPrimitive)
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const panels = inject(SPLITTER_PANELS)
  const generated = createBaseUiId()
  const label = useObservedAttribute(host, 'aria-label')
  const labelledBy = useObservedAttribute(host, 'aria-labelledby')
  inject(DestroyRef).onDestroy(
    panels.add({ value: () => owner.value(), defaultSize: () => owner.defaultSize() }),
  )
  const first = effect(() => {
    first.destroy()
    untracked(panels.touch)
  })
  return {
    defaults: { id: generated },
    props: () => ({
      key: owner.value() ?? generated,
      'aria-label': label() ?? undefined,
      'aria-labelledby': labelledBy() ?? undefined,
    }),
  }
}

/** A Separator is keyed, and names itself by the template's static `aria-label` or `aria-labelledby`. */
export function injectSplitterSeparator(_owner: object): PartHooks {
  const key = Symbol('splitter-separator')
  return {
    props: (authored) => ({
      key,
      'aria-label': authored?.['aria-label'],
      'aria-labelledby': authored?.['aria-labelledby'],
    }),
  }
}
