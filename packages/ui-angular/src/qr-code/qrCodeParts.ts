import { ElementRef, booleanAttribute, inject } from '@angular/core'
import type { QrCodeErrorCorrection } from '@hamur/ui-core'
import { getClipboardTriggerText } from '@hamur/ui-dom'
import type { QrCodeDownloadType } from '@hamur/ui-dom'
import type { PartHooks } from '../internals/primitive'

type Numeric = number | string | null | undefined

const numberOr = (fallback: number) => (value: Numeric) =>
  value === null || value === undefined || value === '' ? fallback : Number(value)

export const toBoost = (value: unknown) => (value === undefined ? true : booleanAttribute(value))
export const toErrorCorrection = (value: QrCodeErrorCorrection | undefined) => value ?? 'M'
export const toQuietZone = numberOr(4)
export const toMinVersion = numberOr(1)
export const toScale = numberOr(10)
export const toFileName = (value: string | null | undefined) => value ?? 'qr-code'
export const toDownloadType = (value: QrCodeDownloadType | null | undefined) => value ?? 'image/png'

interface Labelled {
  ariaLabel(): string | undefined
  ariaLabelledBy(): string | undefined
}

const labels = (owner: Labelled) => ({
  'aria-label': owner.ariaLabel(),
  'aria-labelledby': owner.ariaLabelledBy(),
})

/** An SVG host keeps its attributes' case, which the renderer's lowercase selector match misses on the server. */
const dropSelector = (name: string) =>
  inject<ElementRef<Element>>(ElementRef).nativeElement.removeAttribute(name)

export function injectQrCodeFrame(owner: Labelled): PartHooks {
  dropSelector('hamurQrCodeFrame')
  return { props: () => labels(owner) }
}

export function injectQrCodePattern(_owner?: object): PartHooks {
  dropSelector('hamurQrCodePattern')
  return {}
}

export function injectQrCodeDownloadTrigger(owner: Labelled): PartHooks {
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  return { props: () => ({ ...labels(owner), text: getClipboardTriggerText(host) }) }
}
