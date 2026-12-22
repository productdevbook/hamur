import { pickTabOffsets, resolveTranslateLength } from '@hamur/ui-core'
import type { TabIndicatorGeometry } from '@hamur/ui-core'
import { ownerWindow } from '@hamur/ui-utils/owner'
import { getParentNode, isHTMLElement, isLastTraversableNode } from '@floating-ui/utils/dom'
import { getCssDimensions } from './popups/cssDimensions'

/**
 * Extracts the 2D translation and scale from the element's computed `transform` matrix.
 * The `translate`, `rotate` and `scale` longhands are separate properties and are not reflected
 * in the computed `transform` value.
 *
 * Pass `computedStyle` when the caller has already resolved it to avoid a second lookup.
 */
export function getElementTransform(element: HTMLElement, computedStyle?: CSSStyleDeclaration) {
  const transform = (computedStyle ?? ownerWindow(element).getComputedStyle(element)).transform
  let translateX = 0
  let translateY = 0
  let scale = 1

  if (transform && transform !== 'none') {
    const matrix = transform.match(/matrix(?:3d)?\(([^)]+)\)/)
    if (matrix) {
      const values = matrix[1].split(', ').map(parseFloat)
      if (values.length === 6) {
        translateX = values[4]
        translateY = values[5]
        scale = Math.sqrt(values[0] * values[0] + values[1] * values[1])
      } else if (values.length === 16) {
        translateX = values[12]
        translateY = values[13]
        scale = values[0]
      }
    }
  }

  return { x: translateX, y: translateY, scale }
}

/**
 * The position and size of `target` (the active tab, segment or link) inside `container`, for an
 * indicator's custom properties.
 */
export function getIndicatorGeometry(
  target: HTMLElement,
  container: HTMLElement,
): TabIndicatorGeometry {
  const { width: computedWidth, height: computedHeight } = getCssDimensions(target)
  const { width: containerWidth, height: containerHeight } = getCssDimensions(container)
  const targetRect = target.getBoundingClientRect()
  const containerRect = container.getBoundingClientRect()
  const scaleX = containerWidth > 0 ? containerRect.width / containerWidth : 1
  const scaleY = containerHeight > 0 ? containerRect.height / containerHeight : 1

  // Layout offsets are immune to transforms, but lose sub-pixel precision.
  const layoutOffset = getLayoutOffset(target, container)

  const rectLeft =
    (targetRect.left - containerRect.left) / scaleX + container.scrollLeft - container.clientLeft
  const rectTop =
    (targetRect.top - containerRect.top) / scaleY + container.scrollTop - container.clientTop

  // The rect-based offset is sub-pixel-precise but is derived from projected viewport geometry: a
  // rotation, skew, flip, perspective or 3D transform on the target or any ancestor warps it beyond
  // what the scale division can undo. The target's own translation moves the rect but not the
  // layout offset, so it is stripped from the comparison; the indicator is outside the target and
  // does not inherit its transform.
  const { left, top } = pickTabOffsets({
    layout: layoutOffset,
    rect: { left: rectLeft, top: rectTop },
    tabTranslation: getTranslation(target),
  })

  const width = computedWidth
  const height = computedHeight
  const isPlacedHere = isContainingBlock(container, target)
  return {
    left,
    top,
    width,
    height,
    right: (isPlacedHere ? container.clientWidth : container.scrollWidth) - left - width,
    bottom: (isPlacedHere ? container.clientHeight : container.scrollHeight) - top - height,
  }
}

/**
 * Whether an absolutely positioned child of `container` is placed in its padding box, which does not
 * grow with the content that overflows it.
 */
function isContainingBlock(container: HTMLElement, target: HTMLElement) {
  let parent = target.offsetParent as HTMLElement | null
  while (parent && parent !== container) {
    parent = parent.offsetParent as HTMLElement | null
  }
  // A container in another shadow root than the target is not among the target's offset parents.
  return parent !== null || ownerWindow(container).getComputedStyle(container).position !== 'static'
}

function getLayoutOffset(element: HTMLElement, ancestor: HTMLElement) {
  const elementOffset = getCumulativeOffset(element)
  const ancestorOffset = getCumulativeOffset(ancestor)

  let left = elementOffset.left - ancestorOffset.left - ancestor.clientLeft
  let top = elementOffset.top - ancestorOffset.top - ancestor.clientTop

  // `offsetLeft`/`offsetTop` describe layout, and scrolling doesn't change layout: a scroll
  // container between the target and its container moves it on screen while its layout slot stays
  // put. Subtract that scroll so this offset remains comparable with the rect-based one, otherwise
  // the difference reads as transform distortion, the rect offset is rejected, and the indicator
  // is left behind by the full scroll amount. The container's own scroll is deliberately excluded: the
  // indicator sits inside it and scrolls along with the target.
  //
  // `getParentNode` crosses shadow boundaries (and slots), so a target inside a shadow root still
  // reaches the scroll containers between the two.
  let node: Node | null = getParentNode(element)
  while (isHTMLElement(node) && node !== ancestor && !isLastTraversableNode(node)) {
    left -= node.scrollLeft
    top -= node.scrollTop
    node = getParentNode(node)
  }

  return { left, top }
}

function getCumulativeOffset(element: HTMLElement) {
  let left = 0
  let top = 0
  let currentElement: HTMLElement | null = element

  while (currentElement != null) {
    left += currentElement.offsetLeft
    top += currentElement.offsetTop

    const offsetParent = currentElement.offsetParent as HTMLElement | null
    if (offsetParent != null) {
      left += offsetParent.clientLeft
      top += offsetParent.clientTop
    }

    currentElement = offsetParent
  }

  return { left, top }
}

// The target's own 2D translation, in CSS pixels: the translation component of the computed
// `transform` matrix plus the `translate` longhand. CSS composes the two as
// `translate -> rotate -> scale -> transform`, so adding them is only exact when no rotation or
// scale is in play. That is enough here: with either of those present the agreement check rejects
// the rect-based offset regardless of the translation, and the target's layout slot is used instead.
function getTranslation(element: HTMLElement) {
  const computedStyle = ownerWindow(element).getComputedStyle(element)
  const { x, y } = getElementTransform(element, computedStyle)
  let translateX = x
  let translateY = y

  // The `translate` longhand is a separate property and is not reflected in the computed
  // `transform` matrix. `getComputedStyle` resolves absolute and font-relative lengths to pixels
  // but keeps percentages, which resolve against its border box.
  const { translate } = computedStyle
  if (translate && translate !== 'none') {
    const parts = translate.split(' ')
    translateX += resolveTranslateLength(parts[0], element.offsetWidth)
    translateY += resolveTranslateLength(parts[1], element.offsetHeight)
  }

  return { x: translateX, y: translateY }
}

/** The geometry of a target that is laid out, `null` for one that takes no room. */
export function getMeasuredGeometry(target: HTMLElement, container: HTMLElement) {
  const geometry = getIndicatorGeometry(target, container)
  return geometry.width > 0 && geometry.height > 0 ? geometry : null
}

export function isSameGeometry(a: TabIndicatorGeometry | null, b: TabIndicatorGeometry | null) {
  if (a === null || b === null) {
    return a === b
  }
  return (
    a.left === b.left &&
    a.right === b.right &&
    a.top === b.top &&
    a.bottom === b.bottom &&
    a.width === b.width &&
    a.height === b.height
  )
}
