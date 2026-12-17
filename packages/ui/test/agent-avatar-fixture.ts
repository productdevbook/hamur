import { expect, vi } from 'vitest'
import * as styles from '../styles/agent-avatar.ts'
import { cn } from '../styles/utils.ts'

export const name = 'Researcher'

export const rootClass = 'mt-7'

const sorted = (classes: string) => classes.split(' ').filter(Boolean).toSorted()

const classesOf = (element: Element) => sorted(element.getAttribute('class') ?? '')

function slot(name: string) {
  return document.querySelector<HTMLElement>(`[data-slot="${name}"]`)!
}

/**
 * The avatar thinking: the Root an `img` named by the agent and its state, its classes (as sets,
 * since Angular writes them one by one) and `data-state`, the Face a canvas hidden from assistive
 * technology.
 */
export async function expectAgentAvatar() {
  const root = slot('agent-avatar')
  expect(classesOf(root)).toEqual(sorted(cn(styles.agentAvatarClassName, rootClass)))
  expect(root.getAttribute('data-state')).toBe('thinking')
  expect(root.getAttribute('role')).toBe('img')
  await vi.waitFor(() => expect(root.getAttribute('aria-label')).toBe(`${name} is thinking`))

  const face = slot('agent-avatar-face')
  expect(face.tagName).toBe('CANVAS')
  expect(classesOf(face)).toEqual(sorted(styles.agentAvatarFaceClassName))
  expect(face.getAttribute('aria-hidden')).toBe('true')
  expect(face.getAttribute('data-state')).toBe('thinking')
}

/** A press on the button that sets `done` changes the Root's state and name. */
export async function expectDone(press: (action: () => void) => unknown = (a) => a()) {
  await press(() => document.querySelector<HTMLElement>('[data-testid="done"]')!.click())
  const root = slot('agent-avatar')
  await vi.waitFor(() => expect(root.getAttribute('data-state')).toBe('done'))
  expect(root.getAttribute('aria-label')).toBe(`${name} is done`)
  expect(slot('agent-avatar-face').getAttribute('data-state')).toBe('done')
}
