import {
  DestroyRef,
  ElementRef,
  afterRenderEffect,
  computed,
  effect,
  inject,
  untracked,
} from '@angular/core'
import type { ImageLoadingStatus } from '@hamur/ui-core'
import {
  ImageCropperFieldLink,
  getImageCropperInstructionsText,
  getImageCropperValueKey,
  imageCropperPrimitive,
} from '@hamur/ui-dom/image-cropper'
import { appendNodes } from '../internals/dom'
import { injectFieldContext } from '../internals/fieldContext'
import { injectFormContext } from '../internals/formContext'
import { injectModel } from '../internals/instanceModel'
import { injectLabelable } from '../internals/labelable'
import { useBaseUiId } from '../internals/labelableHooks'
import { generatedId, injectRoot, instanceOf } from '../internals/primitive'
import type { PartHooks } from '../internals/primitive'
import { plain } from '../internals/primitiveForm'
import { lazy, toRef } from '../internals/refs'
import { injectSlotElement } from '../internals/slotElement'
import { injectSlotInput, insertSlotInputAfter } from '../internals/slotInput'
import { injectFormatLocale } from '../internals/ssr'

interface Owner {
  [member: string]: any
}
const numberOr = (fallback: number) => (value: unknown) =>
  value == null || value === '' ? fallback : Number(value)

export const toOptionalNumber = (value: unknown) =>
  value == null || value === '' ? undefined : Number(value)
export const toDefaultZoom = numberOr(1)
export const toMinZoom = numberOr(1)
export const toMaxZoom = numberOr(5)
export const toZoomStep = numberOr(0.1)
export const toDefaultRotation = numberOr(0)
export const toMinWidth = numberOr(1)
export const toMinHeight = numberOr(1)
export const toMaxWidth = numberOr(Infinity)
export const toMaxHeight = numberOr(Infinity)
export const toInitialCoverage = numberOr(0.8)
export const toStep = numberOr(1)
export const toLargeStep = numberOr(10)
export const toGridRows = numberOr(3)
export const toGridColumns = numberOr(3)

const hostOf = () => inject<ElementRef<HTMLElement>>(ElementRef).nativeElement

/**
 * The Root is its Field's control: it registers the crop through `ImageCropperFieldLink`, and the
 * hidden input the Field validates follows it.
 */
export function injectImageCropperRoot(owner: Owner): PartHooks {
  const root = injectRoot(imageCropperPrimitive)
  const own = plain(injectFieldContext())
  const field = new Proxy(own, { get: (_, key) => own[key === 'name' ? 'nameProp' : key] })
  const form = injectFormContext()
  const labelable = injectLabelable()
  const scope = labelable.provided ? plain(labelable) : { ...plain(labelable) }
  const id = useBaseUiId(() => owner.id())
  const value = injectModel(root, getImageCropperValueKey)
  const input = computed(() => ({ id: id(), field, form, labelable: scope, scope: undefined }))
  const link = lazy(() => new ImageCropperFieldLink(instanceOf(root)))
  effect(() => {
    link().write(input() as never)
    untracked(() => root.revision.update((count) => count + 1))
  })
  afterRenderEffect({
    read: () => {
      const next = input()
      void value()
      void root.options!()
      link().sync(next as never)
    },
  })

  const hidden = injectSlotInput(root, 'hiddenInput')
  own.validation.inputRef.current = hidden
  effect(() => {
    const ref = owner.inputRef()
    untracked(() => toRef(ref)?.set(hidden))
  })
  inject(DestroyRef).onDestroy(() => {
    toRef(untracked(owner.inputRef))?.set(null)
    if (own.validation.inputRef.current === hidden) own.validation.inputRef.current = null
  })

  const formatLocale = injectFormatLocale(() => owner.locale())
  return {
    root,
    ownField: true,
    props: (authored) => ({ 'aria-labelledby': authored?.['aria-labelledby'] }),
    options: () => ({
      formatLocale: formatLocale(),
      onZoomChange: (zoom: number, details: unknown) => owner.zoomChange.emit({ zoom, details }),
      onRotationChange: (rotation: number, details: unknown) =>
        owner.rotationChange.emit({ rotation, details }),
      onFlipChange: (flip: unknown, details: unknown) => owner.flipChange.emit({ flip, details }),
    }),
  }
}

export const insertImageCropperHiddenInput = insertSlotInputAfter

/**
 * The Image reports its loading status to its output. `crossorigin` and `referrerpolicy` are not
 * among the slot's attributes, so the part would take the template's own out while hydrating
 * (it removes the attributes named like a member of the owner, which it reads as enumerable keys):
 * `injectImageCropperSource` writes them, and they stay where the server put them.
 */
export function injectImageCropperImage(owner: {
  loadingStatusChange: { emit(status: ImageLoadingStatus): void }
}): PartHooks {
  for (const name of ['crossOrigin', 'referrerPolicy']) {
    Object.defineProperty(owner, name, { enumerable: false })
  }
  return {
    root: injectRoot(imageCropperPrimitive),
    props: () => ({
      onLoadingStatusChange: (status: ImageLoadingStatus) => owner.loadingStatusChange.emit(status),
    }),
  }
}

/**
 * Writes the Image's `crossorigin`, `referrerpolicy` and `src`, in that order, so the request is
 * made with CORS. Angular turns an `[attr.src]` of `undefined` on an `img` into `src=""`, which a
 * host binding would write for a Blob the server cannot show.
 */
export function injectImageCropperSource(owner: Owner) {
  const host = hostOf()
  const write = (name: string, value: string | undefined) => {
    if (value === undefined) host.removeAttribute(name)
    else if (host.getAttribute(name) !== value) host.setAttribute(name, value)
  }
  effect(() => {
    const crossorigin = owner.crossOrigin()
    const referrerpolicy = owner.referrerPolicy()
    const src = (owner.part.attrs() as Record<string, string | undefined>)['src']
    untracked(() => {
      write('crossorigin', crossorigin)
      write('referrerpolicy', referrerpolicy)
      write('src', src)
    })
  })
}

const instructions = new WeakMap<HTMLElement, HTMLElement>()

/** The Area's visually hidden instructions, its last child, which describe it. */
export function injectImageCropperArea(_owner: object): PartHooks {
  const root = injectRoot(imageCropperPrimitive)
  const host = hostOf()
  const span = injectSlotElement(root, 'instructions', 'span')
  const id = generatedId(root, 'instructions', undefined)
  span.element.setAttribute('id', id)
  const text = injectModel(root, getImageCropperInstructionsText)
  effect(() => {
    const next = text().value as string
    untracked(() => {
      if (span.element.textContent !== next) span.element.textContent = next
    })
  })
  effect((onCleanup) => {
    onCleanup(
      untracked(() =>
        instanceOf(root)
          .part('instructions' as never, {})
          .register(id),
      ),
    )
  })
  instructions.set(host, span.element)
  return { root }
}

export const appendImageCropperInstructions = (host: HTMLElement) => {
  const span = instructions.get(host)
  if (span && host.lastChild !== span) appendNodes(host, span)
}
