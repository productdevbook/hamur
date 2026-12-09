// The directives are compiled just in time (vitest.angular.config.mts), which needs the compiler.
import '@angular/compiler'
import { afterEach, describe, expect, it } from 'vitest'
import {
  Meter,
  MeterIndicator,
  MeterLabel,
  MeterTrack,
  MeterValue,
} from '../../angular/meter/meter.ts'
import * as styles from '../../styles/meter.ts'
import { cn } from '../../styles/utils.ts'
import { classes, classesOf } from './classes.ts'
import { itRendersParts, renderTemplate, slot } from './parts.ts'
import { unmountAll } from './render.ts'

afterEach(unmountAll)

const parts = [Meter, MeterTrack, MeterIndicator, MeterLabel, MeterValue]

describe('Meter', () => {
  itRendersParts([
    {
      name: 'MeterLabel',
      imports: parts,
      template: `<div uiMeter [value]="10"><span uiMeterLabel class="mt-7"></span></div>`,
      slot: 'meter-label',
      tag: 'span',
      className: styles.meterLabelClassName,
    },
    {
      name: 'MeterValue',
      imports: parts,
      template: `<div uiMeter [value]="10"><span uiMeterValue class="mt-7"></span></div>`,
      slot: 'meter-value',
      tag: 'span',
      className: styles.meterValueClassName,
    },
  ])

  it('renders its content, then the track and indicator, with class on the root', async () => {
    await renderTemplate(
      parts,
      `<div uiMeter [value]="40" [class]="'mt-7'"><span uiMeterLabel>Storage</span></div>`,
    )
    const root = slot('meter')!
    expect(classes(root)).toEqual(classesOf(cn(styles.meterClassName, 'mt-7')))
    // Base UI also renders a visually hidden span without a data-slot.
    expect(
      [...root.children].map((child) => child.getAttribute('data-slot')).filter(Boolean),
    ).toEqual(['meter-label', 'meter-track'])
    const track = slot('meter-track')!
    expect(classes(track)).toEqual(classesOf(styles.meterTrackClassName))
    expect(track.firstElementChild).toBe(slot('meter-indicator'))
    expect(classes(slot('meter-indicator')!)).toEqual(classesOf(styles.meterIndicatorClassName))
  })

  it('exports the track and indicator, which take class', async () => {
    await renderTemplate(
      parts,
      `<div uiMeter [value]="1">
        <div uiMeterTrack [class]="'mt-7'"><div uiMeterIndicator [class]="'mt-7'"></div></div>
      </div>`,
    )
    const [track] = document.querySelectorAll('[data-slot="meter-track"]')
    expect(classes(track)).toEqual(classesOf(cn(styles.meterTrackClassName, 'mt-7')))
    expect(classes(track.firstElementChild!)).toEqual(
      classesOf(cn(styles.meterIndicatorClassName, 'mt-7')),
    )
  })

  it('gives the value to Base UI: role meter, aria-valuenow and the indicator width', async () => {
    await renderTemplate(parts, `<div uiMeter [value]="25"><span uiMeterValue></span></div>`)
    const root = slot('meter')!
    expect(root.getAttribute('role')).toBe('meter')
    expect(root.getAttribute('aria-valuenow')).toBe('25')
    expect(slot('meter-value')!.textContent).toBe(
      new Intl.NumberFormat(undefined, { style: 'percent' }).format(0.25),
    )
    expect(slot('meter-indicator')!.style.width).toBe('25%')
  })
})
