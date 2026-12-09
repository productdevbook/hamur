// The directives are compiled just in time (vitest.angular.config.mts), which needs the compiler.
import '@angular/compiler'
import { afterEach, describe, expect, it } from 'vitest'
import {
  Progress,
  ProgressIndicator,
  ProgressLabel,
  ProgressTrack,
  ProgressValue,
} from '../../angular/progress/progress.ts'
import * as styles from '../../styles/progress.ts'
import { cn } from '../../styles/utils.ts'
import { classes, classesOf } from './classes.ts'
import { itRendersParts, renderTemplate, slot } from './parts.ts'
import { unmountAll } from './render.ts'

afterEach(unmountAll)

const parts = [Progress, ProgressTrack, ProgressIndicator, ProgressLabel, ProgressValue]

describe('Progress', () => {
  itRendersParts([
    {
      name: 'ProgressLabel',
      imports: parts,
      template: `<div uiProgress [value]="10"><span uiProgressLabel class="mt-7"></span></div>`,
      slot: 'progress-label',
      tag: 'span',
      className: styles.progressLabelClassName,
    },
    {
      name: 'ProgressValue',
      imports: parts,
      template: `<div uiProgress [value]="10"><span uiProgressValue class="mt-7"></span></div>`,
      slot: 'progress-value',
      tag: 'span',
      className: styles.progressValueClassName,
    },
  ])

  it('renders its content, then the track and indicator, with class on the root', async () => {
    await renderTemplate(
      parts,
      `<div uiProgress [value]="40" [class]="'mt-7'"><span uiProgressLabel>Upload</span></div>`,
    )
    const root = slot('progress')!
    expect(classes(root)).toEqual(classesOf(cn(styles.progressClassName, 'mt-7')))
    // Base UI also renders a visually hidden span without a data-slot.
    expect(
      [...root.children].map((child) => child.getAttribute('data-slot')).filter(Boolean),
    ).toEqual(['progress-label', 'progress-track'])
    const track = slot('progress-track')!
    expect(classes(track)).toEqual(classesOf(styles.progressTrackClassName))
    expect(track.firstElementChild).toBe(slot('progress-indicator'))
    expect(classes(slot('progress-indicator')!)).toEqual(
      classesOf(styles.progressIndicatorClassName),
    )
  })

  it('exports the track and indicator, which take class', async () => {
    await renderTemplate(
      parts,
      `<div uiProgress [value]="1">
        <div uiProgressTrack [class]="'mt-7'"><div uiProgressIndicator [class]="'mt-7'"></div></div>
      </div>`,
    )
    const [track] = document.querySelectorAll('[data-slot="progress-track"]')
    expect(classes(track)).toEqual(classesOf(cn(styles.progressTrackClassName, 'mt-7')))
    expect(classes(track.firstElementChild!)).toEqual(
      classesOf(cn(styles.progressIndicatorClassName, 'mt-7')),
    )
  })

  it('gives the value to Base UI: aria-valuenow, the value text and the indicator width', async () => {
    await renderTemplate(parts, `<div uiProgress [value]="40"><span uiProgressValue></span></div>`)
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
