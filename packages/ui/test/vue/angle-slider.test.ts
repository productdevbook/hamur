import { h } from 'vue'
import type { VNode } from 'vue'
import { afterEach, describe, it } from 'vitest'
import * as styles from '../../styles/angle-slider.ts'
import {
  AngleSlider,
  AngleSliderControl,
  AngleSliderIndicator,
  AngleSliderLabel,
  AngleSliderMarker,
  AngleSliderThumb,
  AngleSliderValue,
} from '../../vue/angle-slider'
import { dialMarkers, dialValue, expectDial } from '../angle-slider-fixture.ts'
import { unmountAll } from './mount.ts'
import { itRendersParts, render } from './parts.ts'

afterEach(unmountAll)

const inRoot = (child: VNode) => h(AngleSlider, null, () => child)

describe('AngleSlider', () => {
  itRendersParts([
    {
      name: 'AngleSlider',
      Component: AngleSlider,
      slot: 'angle-slider',
      tag: 'div',
      className: styles.angleSliderClassName,
    },
    {
      name: 'AngleSliderLabel',
      Component: AngleSliderLabel,
      wrap: inRoot,
      slot: 'angle-slider-label',
      tag: 'div',
      className: styles.angleSliderLabelClassName,
    },
    {
      name: 'AngleSliderControl',
      Component: AngleSliderControl,
      wrap: inRoot,
      slot: 'angle-slider-control',
      tag: 'div',
      className: styles.angleSliderControlClassName,
    },
    {
      name: 'AngleSliderIndicator',
      Component: AngleSliderIndicator,
      wrap: inRoot,
      slot: 'angle-slider-indicator',
      tag: 'div',
      className: styles.angleSliderIndicatorClassName,
    },
    {
      name: 'AngleSliderMarker',
      Component: AngleSliderMarker,
      props: { value: 90 },
      wrap: inRoot,
      slot: 'angle-slider-marker',
      tag: 'div',
      className: styles.angleSliderMarkerClassName,
    },
    {
      name: 'AngleSliderThumb',
      Component: AngleSliderThumb,
      wrap: inRoot,
      slot: 'angle-slider-thumb',
      tag: 'div',
      className: styles.angleSliderThumbClassName,
    },
    {
      name: 'AngleSliderValue',
      Component: AngleSliderValue,
      wrap: inRoot,
      slot: 'angle-slider-value',
      tag: 'output',
      className: styles.angleSliderValueClassName,
    },
  ])

  it('renders the Base UI dial: a named group, a range input in the thumb, filled markers', async () => {
    await render(() =>
      h(AngleSlider, { defaultValue: dialValue }, () => [
        h(AngleSliderLabel, null, () => 'Rotation'),
        h(AngleSliderControl, null, () => [
          h(AngleSliderIndicator),
          ...dialMarkers.map((value) => h(AngleSliderMarker, { value })),
          h(AngleSliderValue),
          h(AngleSliderThumb),
        ]),
      ]),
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
