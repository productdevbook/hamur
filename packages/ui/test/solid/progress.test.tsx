import type { JSX } from '@solidjs/web'
import { afterEach, describe, expect, it } from 'vitest'
import {
  Progress,
  ProgressIndicator,
  ProgressLabel,
  ProgressTrack,
  ProgressValue,
} from '../../solid/progress.tsx'
import * as styles from '../../styles/progress.ts'
import { cn } from '../../styles/utils.ts'
import { itRendersParts, slot } from './parts.tsx'
import { cleanup, render } from './render.tsx'

afterEach(cleanup)

const inProgress = (child: () => JSX.Element) => <Progress value={10}>{child()}</Progress>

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

  it('renders its children, then the track and indicator, with class on the root', async () => {
    await render(() => (
      <Progress value={40} class="mt-7">
        <ProgressLabel>Upload</ProgressLabel>
      </Progress>
    ))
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
    await render(() => (
      <Progress value={1}>
        <ProgressTrack class="mt-7">
          <ProgressIndicator class="mt-7" />
        </ProgressTrack>
      </Progress>
    ))
    const tracks = document.querySelectorAll('[data-slot="progress-track"]')
    expect(tracks[0].getAttribute('class')).toBe(cn(styles.progressTrackClassName, 'mt-7'))
    expect(tracks[0].firstElementChild!.getAttribute('class')).toBe(
      cn(styles.progressIndicatorClassName, 'mt-7'),
    )
  })

  it('gives the value to Base UI: aria-valuenow, the value text and the indicator width', async () => {
    await render(() => (
      <Progress value={40}>
        <ProgressValue />
      </Progress>
    ))
    const root = slot('progress')!
    expect(root.getAttribute('role')).toBe('progressbar')
    expect(root.getAttribute('aria-valuenow')).toBe('40')
    expect(root.hasAttribute('data-progressing')).toBe(true)
    expect(slot('progress-value')!.textContent).toBe(
      new Intl.NumberFormat(undefined, { style: 'percent' }).format(0.4),
    )
    expect(slot('progress-indicator')!.style.width).toBe('40%')
  })
})
