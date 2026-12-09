import { afterEach, describe, expect, it } from 'vitest'
import * as styles from '../../styles/meter.ts'
import * as progress from '../../styles/progress.ts'
import { cn } from '../../styles/utils.ts'
import { Meter, MeterLabel, MeterValue } from '../../svelte/meter'
import MeterFixture from './fixtures/MeterFixture.svelte'
import { mount, unmountAll } from './mount.ts'
import { itRendersParts, slot } from './parts.ts'

afterEach(unmountAll)

const inMeter = { Component: Meter, props: { value: 10 } }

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

  it('renders its children, then the track and indicator, with class on the root', async () => {
    await mount(MeterFixture, { value: 40, class: 'mt-7', mode: 'label' })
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
    await mount(MeterFixture, { value: 1, mode: 'parts' })
    const track = document.querySelector('[data-slot="meter-track"]')!
    expect(track.getAttribute('class')).toBe(cn(styles.meterTrackClassName, 'mt-7'))
    expect(track.firstElementChild!.getAttribute('class')).toBe(
      cn(styles.meterIndicatorClassName, 'mt-7'),
    )
  })

  it('gives the value to Base UI: role meter, aria-valuenow, the value text and the indicator width', async () => {
    await mount(MeterFixture, { value: 40, mode: 'value' })
    const root = slot('meter')!
    expect(root.getAttribute('role')).toBe('meter')
    expect(root.getAttribute('aria-valuenow')).toBe('40')
    expect(slot('meter-value')!.textContent).toBe(
      new Intl.NumberFormat(undefined, { style: 'percent' }).format(0.4),
    )
    expect(slot('meter-indicator')!.style.width).toBe('40%')
  })
})

describe('Meter styles', () => {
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
})
