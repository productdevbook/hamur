import {
  DestroyRef,
  ElementRef,
  Renderer2,
  afterRenderEffect,
  effect,
  computed,
  inject,
  untracked,
} from '@angular/core'
import type { VoiceRecorderTimeType } from '@hamur/ui-core'
import {
  VoiceRecorderFieldLink,
  getVoiceRecorderErrorText,
  getVoiceRecorderPartTime,
  getVoiceRecorderViewStatus,
  getVoiceRecorderWaveform,
  voiceRecorderPrimitive,
} from '@hamur/ui-dom/voice-recorder'
import type { VoiceRecorderOptions, VoiceRecorderView } from '@hamur/ui-dom/voice-recorder'
import { useContent } from '../internals/content'
import { appendNodes, replaceChildNodes } from '../internals/dom'
import { injectFieldContext } from '../internals/fieldContext'
import { injectFormContext } from '../internals/formContext'
import { injectModel } from '../internals/instanceModel'
import { injectLabelable } from '../internals/labelable'
import { injectRoot, instanceOf } from '../internals/primitive'
import type { PartHooks } from '../internals/primitive'
import { plain } from '../internals/primitiveForm'
import { lazy } from '../internals/refs'
import { injectSlotElement } from '../internals/slotElement'
import { appendSlotInput, injectSlotInput } from '../internals/slotInput'
import { injectSsrState, markAdded } from '../internals/ssr'
import { useTriggerText } from '../internals/triggerText'

interface Owner {
  [member: string]: any
}

export const toTimeType = (value: unknown) => (value ?? 'elapsed') as VoiceRecorderTimeType

const hostOf = () => inject<ElementRef<HTMLElement>>(ElementRef).nativeElement

/**
 * The Root is its Field's control: it registers the recording through `VoiceRecorderFieldLink`,
 * and the file input the Field validates is its last child.
 */
export function injectVoiceRecorderRoot(_owner: Owner): PartHooks {
  const root = injectRoot(voiceRecorderPrimitive)
  const host = hostOf()
  const own = plain(injectFieldContext())
  const field = new Proxy(own, { get: (_, key) => own[key === 'name' ? 'nameProp' : key] })
  const form = injectFormContext()
  const labelable = injectLabelable()
  const scope = labelable.provided ? plain(labelable) : { ...plain(labelable) }
  const value = injectModel(root, (state: VoiceRecorderView) => state.value)
  const input = computed(() => ({
    id: host.getAttribute('id') ?? root.id,
    field,
    form,
    labelable: scope,
    scope: undefined,
  }))
  const link = lazy(() => new VoiceRecorderFieldLink(instanceOf(root)))
  effect(() => {
    link().write(input() as never)
    untracked(() => root.revision.update((count) => count + 1))
  })
  afterRenderEffect(() => {
    const next = input()
    void value()
    void root.options!()
    link().sync(next as never)
  })

  const file = injectSlotInput(root, 'input')
  own.validation.inputRef.current = file
  inject(DestroyRef).onDestroy(() => {
    if (own.validation.inputRef.current === file) own.validation.inputRef.current = null
  })
  return { root, ownField: true }
}

export const appendVoiceRecorderInput = appendSlotInput

/** The text of the children names the button. */
export function injectVoiceRecorderButton(owner: Owner): PartHooks {
  const text = useTriggerText(hostOf())
  return { props: () => ({ text: text(), 'aria-labelledby': owner.ariaLabelledBy() }) }
}

const tails = new WeakMap<HTMLElement, () => void>()

/** The visually hidden long form and the drawn digits, the only children of the Time. */
export function injectVoiceRecorderTime(owner: Owner): PartHooks {
  const root = injectRoot(voiceRecorderPrimitive)
  const host = hostOf()
  const spoken = injectSlotElement(root, 'timeSpoken', 'span', host)
  const drawn = injectSlotElement(root, 'timeDrawn', 'span', host)
  const text = injectModel(root, (state: VoiceRecorderView, options: VoiceRecorderOptions) =>
    getVoiceRecorderPartTime(state, options, owner.type()),
  )
  effect(() => {
    const parts = text().value
    untracked(() => {
      if (spoken.element.textContent !== parts.spoken) spoken.element.textContent = parts.spoken
      if (drawn.element.textContent !== parts.drawn) drawn.element.textContent = parts.drawn
    })
  })
  tails.set(host, () => replaceChildNodes(host, spoken.element, drawn.element))
  return {}
}

export const appendVoiceRecorderTime = (host: HTMLElement) => tails.get(host)!()

/** One `rect` per bar. */
export function injectVoiceRecorderWaveform(_owner: object): PartHooks {
  const root = injectRoot(voiceRecorderPrimitive)
  const host = hostOf()
  // An SVG element keeps the case of its attribute names, which the renderer removes in lower case.
  host.removeAttribute('hamurVoiceRecorderWaveform')
  const renderer = inject(Renderer2)
  const ssr = injectSsrState()
  const bars = injectModel(root, (state: VoiceRecorderView, options: VoiceRecorderOptions) => {
    void [state.levels, state.value, options.bars, getVoiceRecorderViewStatus(state)]
    return getVoiceRecorderWaveform(state, options)
  })
  const elements: Element[] = []
  effect(() => {
    const next = bars().value
    untracked(() => {
      while (elements.length > next.length) elements.pop()!.remove()
      next.forEach((bar, index) => {
        let element = elements[index]
        if (!element) {
          element = markAdded(
            ssr.adopt<Element>(host, 'rect') ?? (renderer.createElement('rect', 'svg') as Element),
          )
          elements.push(element)
        }
        for (const [name, value] of Object.entries(bar)) element.setAttribute(name, String(value))
        if (element.parentNode !== host) appendNodes(host, element)
      })
    })
  })
  return {}
}

const isContent = (node: ChildNode) =>
  node.nodeType !== 8 && !(node.nodeType === 3 && (node as Text).data.trim() === '')

/** The label of the error, unless the template gave the Error content of its own. */
export function injectVoiceRecorderError(_owner: object): PartHooks {
  const host = hostOf()
  const text = injectModel(
    injectRoot(voiceRecorderPrimitive),
    (state: VoiceRecorderView, options: VoiceRecorderOptions) =>
      getVoiceRecorderErrorText(state, options),
  )
  let managed: boolean | undefined
  useContent(
    host,
    () => text().value,
    () => (managed ??= !Array.from(host.childNodes).some(isContent)),
  )
  return {}
}
