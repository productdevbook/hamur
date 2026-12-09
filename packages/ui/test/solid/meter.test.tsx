import type { JSX } from '@solidjs/web'
import { afterEach, describe, expect, it } from 'vitest'
import { Meter, MeterIndicator, MeterLabel, MeterTrack, MeterValue } from '../../solid/meter.tsx'
import * as styles from '../../styles/meter.ts'
import * as progress from '../../styles/progress.ts'
import { cn } from '../../styles/utils.ts'
import { itRendersParts, slot } from './parts.tsx'
import { cleanup, render } from './render.tsx'

afterEach(cleanup)

const inMeter = (child: () => JSX.Element) => <Meter value={10}>{child()}</Meter>

describe('Meter', () => {
  itRendersParts([
    {
      name: 'MeterLabel',
      Component: MeterLabel,
      wrap: inMeter,
      slot: 'meter-label',
      tag: 'span',
      className: styles.meterLabelClassName,
    },
    {
      name: 'MeterValue',
      Component: MeterValue,
      wrap: inMeter,
      slot: 'meter-value',
      tag: 'span',
      className: styles.meterValueClassName,
    },
  ])

  it('takes base-vega progress classes for every part', () => {
    expect([
      styles.meterClassName,
      styles.meterTrackClassName,
      styles.meterIndicatorClassName,
      styles.meterLabelClassName,
      styles.meterValueClassName,
    ]).toEqual([
      progress.progressClassName,
      progress.progressTrackClassName,
      progress.progressIndicatorClassName,
      progress.progressLabelClassName,
      progress.progressValueClassName,
    ])
  })

  it('renders its children, then the track and indicator, with class on the root', async () => {
    await render(() => (
      <Meter value={40} class="mt-7">
        <MeterLabel>Storage</MeterLabel>
      </Meter>
    ))
    const root = slot('meter')!
    expect(root.getAttribute('class')).toBe(cn(styles.meterClassName, 'mt-7'))
    // Base UI also renders a visually hidden span without a data-slot.
    expect(
      [...root.children].map((child) => child.getAttribute('data-slot')).filter(Boolean),
    ).toEqual(['meter-label', 'meter-track'])
    expect(slot('meter-track')!.getAttribute('class')).toBe(styles.meterTrackClassName)
    expect(slot('meter-indicator')!.getAttribute('class')).toBe(styles.meterIndicatorClassName)
  })

  it('exports the track and indicator, which take class', async () => {
    await render(() => (
      <Meter value={1}>
        <MeterTrack class="mt-7">
          <MeterIndicator class="mt-7" />
        </MeterTrack>
      </Meter>
    ))
    const track = document.querySelector('[data-slot="meter-track"]')!
    expect(track.getAttribute('class')).toBe(cn(styles.meterTrackClassName, 'mt-7'))
    expect(track.firstElementChild!.getAttribute('class')).toBe(
      cn(styles.meterIndicatorClassName, 'mt-7'),
    )
  })

  it('gives the value to Base UI: role meter, aria-valuenow and the indicator width', async () => {
    await render(() => (
      <Meter value={25}>
        <MeterValue />
      </Meter>
    ))
    const root = slot('meter')!
    expect(root.getAttribute('role')).toBe('meter')
    expect(root.getAttribute('aria-valuenow')).toBe('25')
    expect(slot('meter-value')!.textContent).toBe(
      new Intl.NumberFormat(undefined, { style: 'percent' }).format(0.25),
    )
    expect(slot('meter-indicator')!.style.width).toBe('25%')
  })
})
