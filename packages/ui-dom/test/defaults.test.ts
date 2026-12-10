// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest'
import type { Primitive } from '@hamur/ui-core/primitive/index'
import { carouselPrimitive } from '../src/carousel'
import { colorPickerChannelSliderPrimitive, colorPickerPrimitive } from '../src/color-picker'
import { colorSwatchPickerPrimitive } from '../src/color-swatch-picker'
import { compositePrimitive } from '../src/composite'
import { fileUploadPrimitive } from '../src/file-upload'
import { registerHotkey } from '../src/hotkeys'
import { imageCropperPrimitive } from '../src/image-cropper'
import { liveAnnouncerPrimitive } from '../src/live-announcer'
import { marqueePrimitive } from '../src/marquee'
import { paginationPrimitive } from '../src/pagination'
import { passwordInputPrimitive } from '../src/password-input'
import { popconfirmPrimitive } from '../src/popconfirm'
import { popoverPrimitive } from '../src/popover'
import { presencePrimitive } from '../src/presence'
import { ratingPrimitive } from '../src/rating'
import { ratingDisplayPrimitive } from '../src/rating-display'
import { searchFieldPrimitive } from '../src/search-field'
import { segmentGroupItemPrimitive, segmentGroupPrimitive } from '../src/segment-group'
import { skipNavLinkPrimitive } from '../src/skip-nav-link'
import { timerPrimitive } from '../src/timer'
import { tourPrimitive } from '../src/tour-primitive'
import { transferListPrimitive } from '../src/transfer-list-primitive'
import { treePrimitive } from '../src/tree'

const lower = (part: string) => part.charAt(0).toLowerCase() + part.slice(1)

// A controlled option's default is its `defaultX` prop's (`value` gives `defaultValue`).
function defaultsIn(
  descriptors: Record<string, { default?: unknown; controlled?: boolean }> | undefined,
) {
  return Object.fromEntries(
    Object.entries(descriptors ?? {}).flatMap(([key, descriptor]) => {
      if (descriptor.default === undefined) {
        return []
      }
      const name = descriptor.controlled
        ? `default${key.charAt(0).toUpperCase()}${key.slice(1)}`
        : key
      return [[name, descriptor.default]]
    }),
  )
}

/** The defaults the option descriptors hold for a part: the Root's are the options and its slot's props. */
function defaultsOf(primitive: Primitive, part: string) {
  if (part === 'Root') {
    return { ...defaultsIn(primitive.options), ...defaultsIn(primitive.slots.root?.props) }
  }
  const slot = primitive.slots[lower(part)]
  if (!slot) {
    throw new Error(`${primitive.name} has no slot for ${part}`)
  }
  return defaultsIn(slot.props)
}

// The defaults each component's decisions set, held by its option descriptors (BN-453 moved them
// there from `packages/ui-core/src/spec`).
describe('the option descriptors', () => {
  it.each([
    {
      name: 'Carousel Root',
      primitive: carouselPrimitive,
      part: 'Root',
      expected: {
        defaultValue: 0,
        orientation: 'horizontal',
        align: 'start',
        slidesPerMove: 'auto',
        snapType: 'mandatory',
        loop: false,
        autoplay: false,
        autoplayInterval: 5000,
        defaultPlaying: true,
        mouseDrag: false,
        offscreenSlides: 'inert',
        scrollBehavior: 'smooth',
      },
    },
    {
      name: 'Carousel TabList',
      primitive: carouselPrimitive,
      part: 'TabList',
      expected: { activateOnFocus: true, loopFocus: true },
    },
    {
      name: 'Carousel Previous',
      primitive: carouselPrimitive,
      part: 'Previous',
      expected: { disabled: false, focusableWhenDisabled: true, nativeButton: true },
    },
    {
      name: 'Carousel Viewport',
      primitive: carouselPrimitive,
      part: 'Viewport',
      expected: { renderBeforeHydration: false },
    },
    {
      name: 'ColorPicker Root',
      primitive: colorPickerPrimitive,
      part: 'Root',
      expected: {
        format: 'hex',
        colorSpace: 'hsv',
        gamut: 'srgb',
        disabled: false,
        readOnly: false,
        required: false,
      },
    },
    {
      name: 'ColorPicker ChannelSlider',
      primitive: colorPickerChannelSliderPrimitive,
      part: 'Root',
      expected: { orientation: 'horizontal' },
    },
    {
      name: 'ColorPicker EyeDropper',
      primitive: colorPickerPrimitive,
      part: 'EyeDropper',
      expected: { focusableWhenDisabled: true, nativeButton: true },
    },
    {
      name: 'ColorSwatchPicker Root',
      primitive: colorSwatchPickerPrimitive,
      part: 'Root',
      expected: { disabled: false, readOnly: false, required: false, loopFocus: true },
    },
    {
      name: 'ColorSwatchPicker Item',
      primitive: colorSwatchPickerPrimitive,
      part: 'Item',
      expected: { disabled: false, nativeButton: false },
    },
    {
      name: 'Composite Root',
      primitive: compositePrimitive,
      part: 'Root',
      expected: {
        orientation: 'both',
        loopFocus: true,
        enableHomeAndEndKeys: false,
        defaultHighlightedIndex: 0,
        dense: false,
        typeahead: false,
        stopEventPropagation: true,
      },
    },
    {
      name: 'Composite Item',
      primitive: compositePrimitive,
      part: 'Item',
      expected: { disabled: false, focusableWhenDisabled: true },
    },
    {
      name: 'FileUpload Root',
      primitive: fileUploadPrimitive,
      part: 'Root',
      expected: {
        multiple: false,
        minSize: 0,
        allowDrop: true,
        allowPaste: true,
        preventDocumentDrop: true,
      },
    },
    {
      name: 'FileUpload Dropzone',
      primitive: fileUploadPrimitive,
      part: 'Dropzone',
      expected: { nativeButton: false },
    },
    {
      name: 'ImageCropper Root',
      primitive: imageCropperPrimitive,
      part: 'Root',
      expected: {
        minZoom: 1,
        maxZoom: 5,
        zoomStep: 0.1,
        initialCoverage: 0.8,
        wheelZoom: 'ctrl',
        pinchZoom: true,
        maxWidth: Infinity,
      },
    },
    {
      name: 'ImageCropper Grid',
      primitive: imageCropperPrimitive,
      part: 'Grid',
      expected: { rows: 3, columns: 3 },
    },
    {
      name: 'Marquee Root',
      primitive: marqueePrimitive,
      part: 'Root',
      expected: {
        defaultPlaying: true,
        orientation: 'horizontal',
        reverse: false,
        speed: 50,
        loopCount: Infinity,
        overflowOnly: false,
      },
    },
    {
      name: 'Marquee PlayControl',
      primitive: marqueePrimitive,
      part: 'PlayControl',
      expected: { nativeButton: true },
    },
    {
      name: 'Pagination Root',
      primitive: paginationPrimitive,
      part: 'Root',
      expected: {
        defaultValue: 1,
        defaultPageSize: 10,
        siblingCount: 1,
        boundaryCount: 1,
        fixedItems: true,
        hasNextPage: true,
        focusMode: 'tab',
        loopFocus: true,
      },
    },
    {
      name: 'Pagination Next',
      primitive: paginationPrimitive,
      part: 'Next',
      expected: { focusableWhenDisabled: true },
    },
    {
      name: 'PasswordInput Root',
      primitive: passwordInputPrimitive,
      part: 'Root',
      expected: { defaultVisible: false, disabled: false },
    },
    {
      name: 'PasswordInput Toggle',
      primitive: passwordInputPrimitive,
      part: 'Toggle',
      expected: { nativeButton: true },
    },
    {
      name: 'Popconfirm Root, modal trap-focus unlike Popover',
      primitive: popconfirmPrimitive,
      part: 'Root',
      expected: { defaultOpen: false, modal: 'trap-focus' },
    },
    {
      name: 'Popover Root, not modal',
      primitive: popoverPrimitive,
      part: 'Root',
      expected: { modal: false },
    },
    {
      name: 'Popconfirm Trigger',
      primitive: popconfirmPrimitive,
      part: 'Trigger',
      expected: { nativeButton: true },
    },
    {
      name: 'Popconfirm Cancel',
      primitive: popconfirmPrimitive,
      part: 'Cancel',
      expected: { nativeButton: true },
    },
    {
      name: 'Popconfirm Confirm',
      primitive: popconfirmPrimitive,
      part: 'Confirm',
      expected: { nativeButton: true },
    },
    {
      name: 'Presence',
      primitive: presencePrimitive,
      part: 'Root',
      expected: { keepMounted: false },
    },
    {
      name: 'Rating Root',
      primitive: ratingPrimitive,
      part: 'Root',
      expected: {
        max: 5,
        step: 1,
        disabled: false,
        readOnly: false,
        required: false,
        allowClear: false,
        previewOnHover: true,
        loopFocus: false,
        orientation: 'horizontal',
      },
    },
    {
      name: 'Rating Item',
      primitive: ratingPrimitive,
      part: 'Item',
      expected: { disabled: false, nativeButton: false },
    },
    {
      name: 'Rating Clear',
      primitive: ratingPrimitive,
      part: 'Clear',
      expected: { focusableWhenDisabled: true, nativeButton: true },
    },
    {
      name: 'RatingDisplay Root',
      primitive: ratingDisplayPrimitive,
      part: 'Root',
      expected: { max: 5 },
    },
    {
      name: 'SearchField Root',
      primitive: searchFieldPrimitive,
      part: 'Root',
      expected: { defaultValue: '', disabled: false, readOnly: false, loading: false },
    },
    {
      name: 'SearchField Clear',
      primitive: searchFieldPrimitive,
      part: 'Clear',
      expected: { nativeButton: true, keepMounted: false, disabled: false },
    },
    {
      name: 'SegmentGroup Root',
      primitive: segmentGroupPrimitive,
      part: 'Root',
      expected: { disabled: false, readOnly: false, required: false, orientation: 'horizontal' },
    },
    {
      name: 'SegmentGroup Item',
      primitive: segmentGroupItemPrimitive,
      part: 'Root',
      expected: { nativeButton: false },
    },
    {
      name: 'SkipNavLink',
      primitive: skipNavLinkPrimitive,
      part: 'Root',
      expected: { targetId: 'main-content' },
    },
    {
      name: 'Timer Root',
      primitive: timerPrimitive,
      part: 'Root',
      expected: {
        mode: 'countdown',
        interval: 1000,
        largestUnit: 'days',
        autoStart: false,
        overtime: false,
        disabled: false,
      },
    },
    {
      name: 'Timer Trigger',
      primitive: timerPrimitive,
      part: 'Trigger',
      expected: { nativeButton: true, focusableWhenDisabled: true, amount: 60000 },
    },
    {
      name: 'Tour Root',
      primitive: tourPrimitive,
      part: 'Root',
      expected: {
        defaultOpen: false,
        modal: true,
        disablePointerDismissal: true,
        disableTargetInteraction: false,
        keyboardNavigation: true,
        describeTarget: true,
        spotlightPadding: 8,
        spotlightRadius: 'auto',
        targetTimeout: 3000,
        missingTarget: 'skip',
      },
    },
    {
      name: 'Tour Previous',
      primitive: tourPrimitive,
      part: 'Previous',
      expected: { nativeButton: true, focusableWhenDisabled: true },
    },
    {
      name: 'TransferList Root',
      primitive: transferListPrimitive,
      part: 'Root',
      expected: { moveOnDoubleClick: true },
    },
    {
      name: 'TransferList Action',
      primitive: transferListPrimitive,
      part: 'Action',
      expected: { nativeButton: true, focusableWhenDisabled: true },
    },
    {
      name: 'Tree Root',
      primitive: treePrimitive,
      part: 'Root',
      expected: {
        cascadeValue: 'all',
        loopFocus: false,
        expandOnPress: true,
        orientation: 'vertical',
      },
    },
  ])('hold the defaults of $name', ({ primitive, part, expected }) => {
    expect(defaultsOf(primitive as Primitive, part)).toMatchObject(expected)
  })

  it('hold no default for LiveAnnouncer', () => {
    expect(defaultsOf(liveAnnouncerPrimitive as Primitive, 'Root')).toEqual({})
  })

  it('hold no default for the `present` of Presence', () => {
    expect(defaultsOf(presencePrimitive as Primitive, 'Root')).not.toHaveProperty('present')
  })

  it('hold no hover props on the Popconfirm Trigger', () => {
    const trigger = defaultsOf(popconfirmPrimitive as Primitive, 'Trigger')
    expect(trigger).not.toHaveProperty('openOnHover')
    expect(trigger).not.toHaveProperty('delay')
    expect(trigger).not.toHaveProperty('closeDelay')
  })

  it('position Popconfirm as Popover', () => {
    expect(defaultsOf(popconfirmPrimitive as Primitive, 'Positioner')).toEqual(
      defaultsOf(popoverPrimitive as Primitive, 'Positioner'),
    )
  })
})

describe('registerHotkey', () => {
  it('prevents the default action and does not run on a repeat by default', () => {
    const callback = vi.fn()
    const cleanup = registerHotkey('K', callback)
    const press = new KeyboardEvent('keydown', {
      key: 'k',
      code: 'KeyK',
      bubbles: true,
      cancelable: true,
    })
    document.body.dispatchEvent(press)
    expect(press.defaultPrevented).toBe(true)
    expect(callback).toHaveBeenCalledTimes(1)
    const held = new KeyboardEvent('keydown', {
      key: 'k',
      code: 'KeyK',
      bubbles: true,
      cancelable: true,
      repeat: true,
    })
    document.body.dispatchEvent(held)
    expect(callback).toHaveBeenCalledTimes(1)
    cleanup()
  })
})
