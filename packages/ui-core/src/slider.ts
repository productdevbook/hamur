import { clampValue, formatNumber, getRangePercentage, valueToPercent } from './range'

/** `-label` ids: the label of a control whose root has the given id. */
export function getDefaultLabelId(id: string | null | undefined) {
  return id == null ? undefined : `${id}-label`
}

/** The field's label wins over the one the control registered itself. */
export function resolveAriaLabelledBy(
  fieldLabelId: string | undefined,
  localLabelId: string | undefined,
) {
  return fieldLabelId ?? localLabelId
}

export type SliderThumbCollisionBehavior = 'push' | 'swap' | 'none'

export function asc(a: number, b: number) {
  return a - b
}

export function areSliderValuesEqual(
  newValue: number | readonly number[],
  oldValue: number | readonly number[],
) {
  if (newValue === oldValue) {
    return true
  }
  if (!Array.isArray(newValue) || !Array.isArray(oldValue)) {
    return false
  }
  return newValue.length === oldValue.length && newValue.every((v, i) => Object.is(v, oldValue[i]))
}

export interface SliderValues {
  /** Whether the value is an array, including single-thumb arrays. */
  range: boolean
  /** The values, clamped to `[min, max]` and sorted. */
  values: number[]
  /** The value as the field sees it: the array for a range, the number otherwise. */
  fieldValue: number | number[]
}

/** The clamped, sorted values of the unwrapped (possibly unsorted) slider value. */
export function getSliderValues(
  valueUnwrapped: number | readonly number[],
  min: number,
  max: number,
): SliderValues {
  if (!Array.isArray(valueUnwrapped)) {
    const values = [clampValue(valueUnwrapped as number, min, max)]
    return { range: false, values, fieldValue: values[0] }
  }
  const values = (valueUnwrapped as readonly number[])
    .map((value) => clampValue(value, min, max))
    .sort(asc)
  return { range: true, values, fieldValue: values }
}

export function getSliderValue(
  valueInput: number,
  index: number,
  min: number,
  max: number,
  range: boolean,
  values: readonly number[],
) {
  const clamped = clampValue(valueInput, min, max)

  if (!range) {
    return clamped
  }

  const output = values.slice()
  // Bound the new value to the thumb's neighbours.
  output[index] = clampValue(clamped, values[index - 1] ?? -Infinity, values[index + 1] ?? Infinity)
  return output.sort(asc)
}

export function getDecimalPrecision(num: number) {
  if (num === 0) {
    return 0
  }

  // This handles the case when num is very small (0.00000001), js will turn this into 1e-8.
  // When num is bigger than 1 or less than -1 it won't get converted to this notation so it's fine.
  if (Math.abs(num) < 1) {
    const parts = num.toExponential().split('e-')
    const matissaDecimalPart = parts[0].split('.')[1]
    return (matissaDecimalPart ? matissaDecimalPart.length : 0) + parseInt(parts[1], 10)
  }

  const decimalPart = num.toString().split('.')[1]
  return decimalPart ? decimalPart.length : 0
}

export function roundValueToStep(value: number, step: number, min: number) {
  const nearest = Math.round((value - min) / step) * step + min
  return Number(nearest.toFixed(Math.max(getDecimalPrecision(step), getDecimalPrecision(min))))
}

export function validateMinimumDistance(
  values: number | readonly number[],
  step: number,
  minStepsBetweenValues: number,
) {
  if (!Array.isArray(values)) {
    return true
  }

  const minDistance = step * minStepsBetweenValues
  for (let i = 0; i < values.length - 1; i += 1) {
    const left = values[i]
    const right = values[i + 1]
    const tolerance = Number.EPSILON * Math.max(Math.abs(left), Math.abs(right), minDistance)
    if (!(Math.abs(left - right) + Math.min(tolerance, step / 2) >= minDistance)) {
      return false
    }
  }
  return true
}

/**
 * Returns a new array of slider values where attempting to move the thumb at `index`
 * beyond its neighbours "pushes" them while respecting `minStepsBetweenValues`.
 */
export function getPushedThumbValues(
  values: readonly number[],
  index: number,
  nextValue: number,
  min: number,
  max: number,
  step: number,
  minStepsBetweenValues: number,
  initialValues?: readonly number[] | undefined,
): number[] {
  const nextValues = values.slice()
  const minValueDifference = step * minStepsBetweenValues
  const lastIndex = nextValues.length - 1
  const baseInitialValues = initialValues ?? values

  const indexMin = min + index * minValueDifference
  const indexMax = max - (lastIndex - index) * minValueDifference
  nextValues[index] = clampValue(nextValue, indexMin, indexMax)

  for (let i = index + 1; i <= lastIndex; i += 1) {
    const minAllowed = nextValues[i - 1] + minValueDifference
    const maxAllowed = max - (lastIndex - i) * minValueDifference
    const initialValue = baseInitialValues[i]
    let candidate = Math.max(nextValues[i], minAllowed)

    if (initialValue < candidate) {
      candidate = Math.max(initialValue, minAllowed)
    }

    nextValues[i] = clampValue(candidate, minAllowed, maxAllowed)
  }

  for (let i = index - 1; i >= 0; i -= 1) {
    const maxAllowed = nextValues[i + 1] - minValueDifference
    const minAllowed = min + i * minValueDifference
    const initialValue = baseInitialValues[i]
    let candidate = Math.min(nextValues[i], maxAllowed)

    if (initialValue > candidate) {
      candidate = Math.min(initialValue, maxAllowed)
    }

    nextValues[i] = clampValue(candidate, minAllowed, maxAllowed)
  }

  for (let i = 0; i <= lastIndex; i += 1) {
    nextValues[i] = Number(nextValues[i].toFixed(12))
  }

  return nextValues
}

export interface ResolveThumbCollisionResult {
  value: number | number[]
  thumbIndex: number
  didSwap: boolean
}

export function resolveThumbCollision(
  behavior: SliderThumbCollisionBehavior,
  values: readonly number[],
  currentValues: readonly number[] | null | undefined,
  initialValues: readonly number[] | null | undefined,
  pressedIndex: number,
  nextValue: number,
  min: number,
  max: number,
  step: number,
  minStepsBetweenValues: number,
): ResolveThumbCollisionResult {
  const activeValues = currentValues ?? values
  const baselineValues = initialValues ?? values
  const range = activeValues.length > 1

  if (!range) {
    return {
      value: nextValue,
      thumbIndex: 0,
      didSwap: false,
    }
  }

  const minValueDifference = step * minStepsBetweenValues

  // `push` does its own copy/bounds/rounding pass in `getPushedThumbValues`, so it must not
  // pay for the neighbor-clamp setup below (this is the hottest path — `push` is the default).
  if (behavior === 'push') {
    return {
      value: getPushedThumbValues(
        activeValues,
        pressedIndex,
        nextValue,
        min,
        max,
        step,
        minStepsBetweenValues,
      ),
      thumbIndex: pressedIndex,
      didSwap: false,
    }
  }

  // Shared by `swap` and `none`.
  const candidateValues = activeValues.slice()
  const previousNeighbor = candidateValues[pressedIndex - 1]
  const nextNeighbor = candidateValues[pressedIndex + 1]
  const lowerBound = previousNeighbor != null ? previousNeighbor + minValueDifference : min
  const upperBound = nextNeighbor != null ? nextNeighbor - minValueDifference : max
  const pressedValueAfterClamp = Number(clampValue(nextValue, lowerBound, upperBound).toFixed(12))
  candidateValues[pressedIndex] = pressedValueAfterClamp

  switch (behavior) {
    case 'swap': {
      const pressedInitialValue = activeValues[pressedIndex]
      const epsilon = 1e-7

      const movingForward = nextValue > pressedInitialValue
      const movingBackward = nextValue < pressedInitialValue

      const shouldSwapForward =
        movingForward && nextNeighbor != null && nextValue >= nextNeighbor - epsilon
      const shouldSwapBackward =
        movingBackward && previousNeighbor != null && nextValue <= previousNeighbor + epsilon

      if (!shouldSwapForward && !shouldSwapBackward) {
        return {
          value: candidateValues,
          thumbIndex: pressedIndex,
          didSwap: false,
        }
      }

      const targetIndex = shouldSwapForward ? pressedIndex + 1 : pressedIndex - 1

      const initialValuesForPush = candidateValues.map((_, index) => {
        if (index === pressedIndex) {
          return pressedValueAfterClamp
        }

        const baseline = baselineValues[index]
        if (baseline != null) {
          return baseline
        }

        return activeValues[index]
      })

      let nextValueForTarget = nextValue
      if (shouldSwapForward) {
        nextValueForTarget = Math.max(nextValue, candidateValues[targetIndex])
      } else {
        nextValueForTarget = Math.min(nextValue, candidateValues[targetIndex])
      }

      const adjustedValues = getPushedThumbValues(
        candidateValues,
        targetIndex,
        nextValueForTarget,
        min,
        max,
        step,
        minStepsBetweenValues,
        initialValuesForPush,
      )

      const neighborIndex = shouldSwapForward ? targetIndex - 1 : targetIndex + 1

      const previousValue = adjustedValues[neighborIndex - 1]
      const nextValueAfter = adjustedValues[neighborIndex + 1]

      let neighborLowerBound = previousValue != null ? previousValue + minValueDifference : min
      neighborLowerBound = Math.max(neighborLowerBound, min + neighborIndex * minValueDifference)

      let neighborUpperBound = nextValueAfter != null ? nextValueAfter - minValueDifference : max
      neighborUpperBound = Math.min(
        neighborUpperBound,
        max - (adjustedValues.length - 1 - neighborIndex) * minValueDifference,
      )

      const restoredValue = clampValue(
        pressedValueAfterClamp,
        neighborLowerBound,
        neighborUpperBound,
      )
      adjustedValues[neighborIndex] = Number(restoredValue.toFixed(12))

      return {
        value: adjustedValues,
        thumbIndex: targetIndex,
        didSwap: true,
      }
    }
    case 'none':
    default: {
      return {
        value: candidateValues,
        thumbIndex: pressedIndex,
        didSwap: false,
      }
    }
  }
}

export interface SliderPointerMetrics {
  vertical: boolean
  rtl: boolean
  /** The control's bounding rect. */
  rect: { width: number; height: number; bottom: number; left: number; right: number }
  /** Border plus padding at the start and end edges of the control. */
  controlOffset: { start: number; end: number }
  /** Half the thumb size for inset sliders, otherwise `0`. */
  insetThumbOffset: number
  /** The px distance between the pointer and the center of a pressed thumb. */
  thumbCenterOffset: number
  finger: { x: number; y: number }
}

/** The value (rounded to the step, clamped) under the finger. */
export function getSliderValueAtPointer(
  metrics: SliderPointerMetrics,
  min: number,
  max: number,
  step: number,
) {
  const { vertical, rtl, rect, controlOffset, insetThumbOffset, thumbCenterOffset, finger } =
    metrics

  const controlSize =
    (vertical ? rect.height : rect.width) -
    controlOffset.start -
    controlOffset.end -
    insetThumbOffset * 2
  const fingerX = finger.x - thumbCenterOffset
  const fingerY = finger.y - thumbCenterOffset

  const valueSize = vertical
    ? rect.bottom - fingerY - controlOffset.end
    : (rtl ? rect.right - fingerX : fingerX - rect.left) - controlOffset.start
  // the value at the finger origin scaled down to fit the range [0, 1]
  const valueRescaled = clampValue((valueSize - insetThumbOffset) / controlSize, 0, 1)

  let newValue = (max - min) * valueRescaled + min
  newValue = roundValueToStep(newValue, step, min)
  return clampValue(newValue, min, max)
}

/**
 * When the pressed thumb sits at `max` with others stacked at `max` below it, the lowest of the
 * stack is the one to move.
 */
export function getPressedThumbIndexAtMax(
  values: readonly number[],
  pressedThumbIndex: number,
  max: number,
) {
  if (values[pressedThumbIndex] !== max) {
    return pressedThumbIndex
  }

  let candidateIndex = pressedThumbIndex
  while (candidateIndex > 0 && values[candidateIndex - 1] === max) {
    candidateIndex -= 1
  }
  return candidateIndex
}

/**
 * The thumb closest to the finger. `midpoints` holds each thumb's center along the axis, or
 * `null` for a missing or disabled thumb. Ties go to the later thumb.
 */
export function getClosestThumbIndex(fingerCoord: number, midpoints: readonly (number | null)[]) {
  let closestThumbIndex = -1
  let minDistance: number | undefined

  for (let i = 0; i < midpoints.length; i += 1) {
    const midpoint = midpoints[i]
    if (midpoint != null) {
      const distance = Math.abs(fingerCoord - midpoint)

      if (minDistance === undefined || distance <= minDistance) {
        closestThumbIndex = i
        minDistance = distance
      }
    }
  }

  return closestThumbIndex
}

/** The thumb's center as a percentage of an inset control, in px terms. */
export function getSliderInsetPosition(
  controlSide: number,
  thumbSide: number,
  thumbValuePercent: number,
): number | undefined {
  // the total travel distance adjusted to account for the thumb size
  const controlSize = controlSide - thumbSide
  // px distance from the starting edge (inline-start or bottom) to the thumb center
  const thumbOffsetFromControlEdge = thumbSide / 2 + (controlSize * thumbValuePercent) / 100
  const nextPositionPercent = (thumbOffsetFromControlEdge / controlSide) * 100
  // `min === max` has no valid position, which hides the thumb.
  return Number.isFinite(nextPositionPercent) ? nextPositionPercent : undefined
}

/** Which indicator edge a thumb drives: `0` start, `1` end, `-1` none. */
export function getIndicatorEdge(index: number, last: boolean) {
  if (index === 0) {
    return 0
  }
  return last ? 1 : -1
}

export function getDefaultSliderAriaValueText(
  values: readonly number[],
  index: number,
  format: Intl.NumberFormatOptions | undefined,
  locale: Intl.LocalesArgument | undefined,
): string | undefined {
  if (index < 0) {
    return undefined
  }

  if (values.length === 2) {
    return `${formatNumber(values[index], locale, format)} ${index === 0 ? 'start' : 'end'} range`
  }

  return format ? formatNumber(values[index], locale, format) : undefined
}

export const SLIDER_COMPOSITE_KEYS: ReadonlySet<string> = new Set([
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'Home',
  'End',
])
export const SLIDER_KEYS: ReadonlySet<string> = new Set([
  ...SLIDER_COMPOSITE_KEYS,
  'PageUp',
  'PageDown',
])

function getSteppedSliderValue(
  thumbValue: number,
  increment: number,
  direction: number,
  min: number,
  max: number,
): number {
  const value = thumbValue + increment * direction
  const roundedValue = Number(
    value.toFixed(
      Math.max(
        getDecimalPrecision(thumbValue),
        getDecimalPrecision(increment),
        getDecimalPrecision(min),
      ),
    ),
  )
  return clampValue(roundedValue, min, max)
}

export interface SliderKeyDownOptions {
  key: string
  shiftKey: boolean
  rtl: boolean
  thumbValue: number
  index: number
  /** The slider's values, one per thumb. */
  values: readonly number[]
  min: number
  max: number
  step: number
  largeStep: number
  minStepsBetweenValues: number
}

/** The value a key press moves a thumb to, or `null` when the key does nothing. */
export function getSliderKeyDownValue(options: SliderKeyDownOptions): number | null {
  const { key, rtl, thumbValue, index, values, min, max, step, largeStep, minStepsBetweenValues } =
    options
  const range = values.length > 1

  let direction = 0
  let increment = options.shiftKey ? largeStep : step
  switch (key) {
    case 'ArrowUp':
      direction = 1
      break
    case 'ArrowRight':
      direction = rtl ? -1 : 1
      break
    case 'ArrowDown':
      direction = -1
      break
    case 'ArrowLeft':
      direction = rtl ? 1 : -1
      break
    case 'PageUp':
      increment = largeStep
      direction = 1
      break
    case 'PageDown':
      increment = largeStep
      direction = -1
      break
    case 'End':
      return range && Number.isFinite(values[index + 1])
        ? values[index + 1] - step * minStepsBetweenValues
        : max
    case 'Home':
      return range && Number.isFinite(values[index - 1])
        ? values[index - 1] + step * minStepsBetweenValues
        : min
    default:
      return null
  }

  return getSteppedSliderValue(
    roundValueToStep(thumbValue, step, min),
    increment,
    direction,
    min,
    max,
  )
}

export interface SliderIndicatorStyleOptions {
  vertical: boolean
  range: boolean
  inset: boolean
  start: number | undefined
  end: number | undefined
  forceHidden: boolean
}

/** The inline style of the indicator. */
export function getSliderIndicatorStyle(
  options: SliderIndicatorStyleOptions,
): Record<string, string | number | undefined> {
  const { vertical, range, inset, start, end, forceHidden } = options

  const styles: Record<string, string | number | undefined> = {
    visibility:
      forceHidden || (inset && (start === undefined || (range && end === undefined)))
        ? 'hidden'
        : undefined,
    position: vertical ? 'absolute' : 'relative',
    [vertical ? 'width' : 'height']: 'inherit',
  }

  let startValue: string = `${start ?? 0}%`
  let sizeValue: string = `${(end ?? 0) - (start ?? 0)}%`

  if (inset) {
    styles['--start-position'] = startValue
    startValue = 'var(--start-position)'

    if (range) {
      styles['--relative-size'] = sizeValue
      sizeValue = 'var(--relative-size)'
    }
  }

  styles[vertical ? 'bottom' : 'insetInlineStart'] = range ? startValue : 0
  styles[vertical ? 'height' : 'width'] = range ? sizeValue : startValue

  return styles
}

/** The indicator's edge percentages for a non-inset slider. */
export function getSliderIndicatorEdges(values: readonly number[], min: number, max: number) {
  return {
    start: valueToPercent(values[0], min, max),
    end: valueToPercent(values[values.length - 1], min, max),
  }
}

/**
 * The Root's `--slider-range-start` and `--slider-range-end`, inherited by every part: the first
 * and the last value as percentages of `min` to `max`, both measured from `min`. One value starts
 * at `0%`.
 */
export function getSliderRootStyle(
  values: readonly number[],
  min: number,
  max: number,
): Record<string, string> {
  const start = values.length > 1 ? getRangePercentage(values[0], min, max) : 0
  const end = getRangePercentage(values[values.length - 1], min, max)
  return { '--slider-range-start': `${start}%`, '--slider-range-end': `${end}%` }
}

export interface SliderThumbStyleOptions {
  vertical: boolean
  rtl: boolean
  inset: boolean
  thumbValuePercent: number
  positionPercent: number | undefined
  range: boolean
  activeIndex: number
  index: number
  safeLastUsedThumbIndex: number
  /** The slider renders before hydration, so an inset thumb stays hidden until it is measured. */
  hideUntilHydrated: boolean
}

/**
 * The inline style of a thumb, or `null` when the thumb must be visually hidden: it has no
 * position (`min === max`).
 */
export function getSliderThumbStyle(
  options: SliderThumbStyleOptions,
): Record<string, string | number | undefined> | null {
  const { vertical, rtl, inset, thumbValuePercent, positionPercent, range, activeIndex, index } =
    options

  let zIndex: number | undefined
  if (range) {
    if (activeIndex === index) {
      zIndex = 2
    } else if (options.safeLastUsedThumbIndex === index) {
      zIndex = 1
    }
  } else if (activeIndex === index) {
    zIndex = 1
  }

  if (!inset && !Number.isFinite(thumbValuePercent)) {
    return null
  }

  const startEdge = vertical ? 'bottom' : 'insetInlineStart'
  const crossOffsetProperty = vertical ? 'left' : 'top'

  return {
    position: 'absolute',
    [startEdge]: inset ? 'var(--position)' : `${thumbValuePercent}%`,
    [crossOffsetProperty]: '50%',
    translate: `${(vertical || !rtl ? -1 : 1) * 50}% ${(vertical ? 1 : -1) * 50}%`,
    zIndex,
    ...(inset && {
      '--position': `${positionPercent ?? 0}%`,
      visibility: options.hideUntilHydrated || positionPercent === undefined ? 'hidden' : undefined,
    }),
  }
}

/** The CSS `writing-mode` of a vertical slider's input. */
export function getSliderWritingMode(vertical: boolean, rtl: boolean) {
  if (!vertical) {
    return undefined
  }
  return rtl ? 'vertical-rl' : 'vertical-lr'
}

/** The formatted values, and the default text of the value output. */
export function formatSliderValues(
  values: readonly number[],
  locale: Intl.LocalesArgument | undefined,
  format: Intl.NumberFormatOptions | undefined,
) {
  return values.map((value) => formatNumber(value, locale, format))
}
