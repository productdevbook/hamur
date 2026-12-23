export const THUMB = 'input[type="range"], [role="slider"]'

const UP = ['ArrowRight', 'ArrowUp', 'PageUp', 'End']
const DOWN = ['ArrowLeft', 'ArrowDown', 'PageDown', 'Home']

/** What a slider's thumb holds: a native range, or an element with the role. */
export function rangeOf(thumb: Element) {
  const [value, min, max] =
    thumb instanceof HTMLInputElement
      ? [thumb.value, thumb.min || '0', thumb.max || '100']
      : ['now', 'min', 'max'].map((name) => thumb.getAttribute(`aria-value${name}`))
  return { value: Number(value), min: Number(min), max: Number(max) }
}

/** `keys` without the ones that would take the slider past its end. */
export function movable(keys: string[], thumb: Element | null) {
  if (!thumb) return keys
  const { value, min, max } = rangeOf(thumb)
  return keys.filter(
    (key) => !(value >= max && UP.includes(key)) && !(value <= min && DOWN.includes(key)),
  )
}
