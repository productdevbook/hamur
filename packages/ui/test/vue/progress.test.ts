import { h } from 'vue'
import type { VNode } from 'vue'
import { afterEach, describe, expect, it } from 'vitest'
import * as styles from '../../styles/progress.ts'
import { cn } from '../../styles/utils.ts'
import {
  Progress,
  ProgressIndicator,
  ProgressLabel,
  ProgressTrack,
  ProgressValue,
} from '../../vue/progress'
import { unmountAll } from './mount.ts'
import { itRendersParts, render, slot } from './parts.ts'

afterEach(unmountAll)

const inProgress = (child: VNode) => h(Progress, { value: 10 }, () => child)

describe('Progress', () => {
  itRendersParts([
    {
      name: 'ProgressLabel',
      Component: ProgressLabel,
      wrap: inProgress,
      slot: 'progress-label',
      tag: 'span',
      className: styles.progressLabelClassName,
    },
    {
      name: 'ProgressValue',
      Component: ProgressValue,
      wrap: inProgress,
      slot: 'progress-value',
      tag: 'span',
      className: styles.progressValueClassName,
    },
  ])

  it('renders its slot, then the track and indicator, with class on the root', async () => {
    await render(() =>
      h(Progress, { value: 40, class: 'mt-7' }, () => h(ProgressLabel, null, () => 'Upload')),
    )
    const root = slot('progress')!
    expect(root.getAttribute('class')).toBe(cn(styles.progressClassName, 'mt-7'))
    // Base UI also renders a visually hidden span without a data-slot.
    expect(
      [...root.children].map((child) => child.getAttribute('data-slot')).filter(Boolean),
    ).toEqual(['progress-label', 'progress-track'])
    expect(slot('progress-track')!.getAttribute('class')).toBe(styles.progressTrackClassName)
    expect(slot('progress-indicator')!.getAttribute('class')).toBe(
      styles.progressIndicatorClassName,
    )
  })

  it('exports the track and indicator, which take class', async () => {
    await render(() =>
      h(Progress, { value: 1 }, () =>
        h(ProgressTrack, { class: 'mt-7' }, () => h(ProgressIndicator, { class: 'mt-7' })),
      ),
    )
    const track = document.querySelector('[data-slot="progress-track"]')!
    expect(track.getAttribute('class')).toBe(cn(styles.progressTrackClassName, 'mt-7'))
    expect(track.firstElementChild!.getAttribute('class')).toBe(
      cn(styles.progressIndicatorClassName, 'mt-7'),
    )
  })

  it('gives the value to Base UI: role progressbar, aria-valuenow and the indicator width', async () => {
    await render(() => h(Progress, { value: 40 }, () => h(ProgressValue)))
    const root = slot('progress')!
    expect(root.getAttribute('role')).toBe('progressbar')
    expect(root.getAttribute('aria-valuenow')).toBe('40')
    expect(root.hasAttribute('data-progressing')).toBe(true)
    expect(slot('progress-value')!.textContent).toBe(
      new Intl.NumberFormat(undefined, { style: 'percent' }).format(0.4),
    )
    expect(slot('progress-indicator')!.style.width).toBe('40%')
  })

  it('hands its value slot the formatted value and the value', async () => {
    await render(() =>
      h(Progress, { value: 40 }, () =>
        h(ProgressValue, null, {
          default: (formatted: string, value: number) => `${value} (${formatted})`,
        }),
      ),
    )
    expect(slot('progress-value')!.textContent).toBe(
      `40 (${new Intl.NumberFormat(undefined, { style: 'percent' }).format(0.4)})`,
    )
  })
})
