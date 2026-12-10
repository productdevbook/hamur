// The directives are compiled just in time (vitest.angular.config.mts), which needs the compiler.
import '@angular/compiler'
import { afterEach, describe, it } from 'vitest'
import {
  AngleSlider,
  AngleSliderControl,
  AngleSliderIndicator,
  AngleSliderLabel,
  AngleSliderMarker,
  AngleSliderThumb,
  AngleSliderValue,
} from '../../angular/angle-slider/angle-slider.ts'
import * as styles from '../../styles/angle-slider.ts'
import { dialMarkers, dialValue, expectDial } from '../angle-slider-fixture.ts'
import { itRendersParts, renderTemplate } from './parts.ts'
import { unmountAll } from './render.ts'

afterEach(unmountAll)

const parts = [
  AngleSlider,
  AngleSliderLabel,
  AngleSliderControl,
  AngleSliderIndicator,
  AngleSliderMarker,
  AngleSliderThumb,
  AngleSliderValue,
]

const inRoot = (child: string) => `<div uiAngleSlider>${child}</div>`

describe('AngleSlider', () => {
  itRendersParts([
    {
      name: 'AngleSlider',
      imports: parts,
      template: `<div uiAngleSlider class="mt-7"></div>`,
      slot: 'angle-slider',
      tag: 'div',
      className: styles.angleSliderClassName,
    },
    {
      name: 'AngleSliderLabel',
      imports: parts,
      template: inRoot(`<div uiAngleSliderLabel class="mt-7"></div>`),
      slot: 'angle-slider-label',
      tag: 'div',
      className: styles.angleSliderLabelClassName,
    },
    {
      name: 'AngleSliderControl',
      imports: parts,
      template: inRoot(`<div uiAngleSliderControl class="mt-7"></div>`),
      slot: 'angle-slider-control',
      tag: 'div',
      className: styles.angleSliderControlClassName,
    },
    {
      name: 'AngleSliderIndicator',
      imports: parts,
      template: inRoot(`<div uiAngleSliderIndicator class="mt-7"></div>`),
      slot: 'angle-slider-indicator',
      tag: 'div',
      className: styles.angleSliderIndicatorClassName,
    },
    {
      name: 'AngleSliderMarker',
      imports: parts,
      template: inRoot(`<div uiAngleSliderMarker [value]="90" class="mt-7"></div>`),
      slot: 'angle-slider-marker',
      tag: 'div',
      className: styles.angleSliderMarkerClassName,
    },
    {
      name: 'AngleSliderThumb',
      imports: parts,
      template: inRoot(`<div uiAngleSliderThumb class="mt-7"></div>`),
      slot: 'angle-slider-thumb',
      tag: 'div',
      className: styles.angleSliderThumbClassName,
    },
    {
      name: 'AngleSliderValue',
      imports: parts,
      template: inRoot(`<output uiAngleSliderValue class="mt-7"></output>`),
      slot: 'angle-slider-value',
      tag: 'output',
      className: styles.angleSliderValueClassName,
    },
  ])

  it('renders the Base UI dial: a named group, a range input in the thumb, filled markers', async () => {
    const markers = dialMarkers
      .map((value) => `<div uiAngleSliderMarker [value]="${value}"></div>`)
      .join('')
    await renderTemplate(
      parts,
      `<div uiAngleSlider [defaultValue]="${dialValue}">
        <div uiAngleSliderLabel>Rotation</div>
        <div uiAngleSliderControl>
          <div uiAngleSliderIndicator></div>
          ${markers}
          <output uiAngleSliderValue></output>
          <div uiAngleSliderThumb></div>
        </div>
      </div>`,
    )
    expectDial({
      root: styles.angleSliderClassName,
      label: styles.angleSliderLabelClassName,
      control: styles.angleSliderControlClassName,
      indicator: styles.angleSliderIndicatorClassName,
      marker: styles.angleSliderMarkerClassName,
      thumb: styles.angleSliderThumbClassName,
      value: styles.angleSliderValueClassName,
    })
  })
})
