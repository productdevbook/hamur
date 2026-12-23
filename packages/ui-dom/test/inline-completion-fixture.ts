import type { AnyInstance } from '@hamur/ui-core'
import type { loadKernel } from '../../ui-core/test/primitive/kernel'
import { bindPart } from '../src/primitive'

type Kernel = Awaited<ReturnType<typeof loadKernel>>
type Options = Record<string, unknown>

export async function loadInlineCompletion(load: typeof loadKernel) {
  const k = await load()
  return {
    k,
    ...(await import('../src/inline-completion')),
    ...(await import('../src/prompt-input')),
  }
}
export type Loaded = Awaited<ReturnType<typeof loadInlineCompletion>>

function part(
  instance: AnyInstance,
  slot: string,
  element: HTMLElement,
  props: Record<string, unknown> = {},
) {
  const written: Record<string, string | undefined> = {}
  const stop = instance.part(slot as never, props).watch(
    () => props,
    ({ attrs }) => {
      for (const [name, value] of Object.entries(attrs)) {
        if (written[name] === value) continue
        written[name] = value
        if (value === undefined) element.removeAttribute(name)
        else element.setAttribute(name, value)
      }
    },
  )
  const unbind = bindPart(instance, slot, element, props)
  return () => {
    unbind()
    stop()
  }
}

const create = (k: Kernel, primitive: unknown, options: Options) =>
  k.kernel.createInstance(
    primitive as never,
    {
      host: k.testHost.host(),
      options,
    } as never,
  ) as unknown as AnyInstance

export function renderInlineCompletion(
  s: Loaded,
  options: Options = {},
  {
    value = '',
    css = '',
    tag = 'textarea' as 'textarea' | 'input',
    dir = '',
    maxLength = -1,
    field = {} as Options,
    prompt = undefined as Options | undefined,
    form = false,
  } = {},
) {
  const cleanups: (() => void)[] = []
  const root = create(s.k, s.inlineCompletionPrimitive, options)
  const element = document.createElement('div')
  const input = document.createElement(tag) as HTMLTextAreaElement
  const ghost = document.createElement('div')
  const accept = document.createElement('button')
  const status = document.createElement('span')
  input.style.cssText = css
  input.value = value
  if (dir) input.dir = dir
  if (maxLength >= 0) input.maxLength = maxLength

  let promptRoot: AnyInstance | undefined
  let bindInput = (_: HTMLElement) => () => {}
  let owner: HTMLElement = element
  if (prompt || form) {
    const box = document.createElement('form')
    box.addEventListener('submit', (event) => event.preventDefault())
    element.append(box)
    owner = box
  }
  owner.append(input)
  element.append(ghost, accept, status)
  document.body.append(element)
  if (prompt) {
    promptRoot = create(s.k, s.promptInputPrimitive, prompt)
    const control = create(s.k, s.promptInputInputPrimitive, {
      ...field,
      root: promptRoot,
      completion: root,
    })
    cleanups.push(part(control, 'root', input), part(promptRoot, 'root', owner))
  } else {
    const control = create(s.k, s.inlineCompletionInputPrimitive, {
      ...field,
      root,
      multiline: tag === 'textarea',
    })
    bindInput = (field) => part(control, 'root', field)
  }
  let unbindInput = bindInput(input)
  cleanups.push(
    () => unbindInput(),
    part(root, 'ghost', ghost),
    part(root, 'accept', accept),
    part(root, 'status', status),
    part(root, 'root', element),
  )

  const edit = (next: string, inputType: string | undefined, caret = next.length) => {
    input.value = next
    input.setSelectionRange(caret, caret)
    input.dispatchEvent(new InputEvent('input', { bubbles: true, inputType }))
  }
  return {
    root,
    element,
    form: owner as HTMLFormElement,
    input,
    ghost,
    accept,
    status,
    edit,
    type: (text: string) => edit(input.value + text, 'insertText'),
    rebind(next: HTMLElement = input) {
      unbindInput()
      if (next !== input) input.replaceWith(next)
      unbindInput = bindInput(next)
    },
    unmount() {
      for (const cleanup of cleanups.splice(0)) cleanup()
      root.destroy()
      element.remove()
    },
  }
}

export function press(target: Element, key: string, init: KeyboardEventInit = {}) {
  const event = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key, ...init })
  target.dispatchEvent(event)
  return event
}
