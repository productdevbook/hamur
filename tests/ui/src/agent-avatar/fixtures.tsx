import * as React from 'react'
import { onTestFinished, vi } from 'vitest'
import { AgentAvatar } from '@base-ui/react/agent-avatar'
import { act, fireEvent, screen } from '@mui/internal-test-utils'

/**
 * Shared by the AgentAvatar suite. Upstream has no such component: the research note and the
 * decision in `docs/design/log/` are the spec.
 *
 * Elements are found by `data-testid`: `root`, `face`; the status region is the Root's last
 * element child.
 */

export interface AvatarProps {
  rootProps?: Record<string, any>
  faceProps?: Record<string, any>
  noFace?: boolean
}

export function Avatar(props: AvatarProps) {
  return (
    <AgentAvatar.Root data-testid="root" state="idle" {...props.rootProps}>
      {props.noFace ? null : <AgentAvatar.Face data-testid="face" {...props.faceProps} />}
    </AgentAvatar.Root>
  )
}

export function Basic(props: AvatarProps) {
  return <Avatar {...props} />
}

export function Named(props: AvatarProps) {
  return <Avatar {...props} rootProps={{ name: 'Researcher', ...props.rootProps }} />
}

export function Decorative(props: AvatarProps) {
  return <Avatar {...props} rootProps={{ decorative: true, ...props.rootProps }} />
}

/** The state comes from the parent: every button sets one. */
export function Switch(props: AvatarProps & { states: string[] }) {
  const [state, setState] = React.useState('idle')
  return (
    <div>
      {props.states.map((next) => (
        <button key={next} type="button" data-testid={`set-${next}`} onClick={() => setState(next)}>
          {next}
        </button>
      ))}
      <Avatar {...props} rootProps={{ state, ...props.rootProps }} />
    </div>
  )
}

export const root = () => screen.getByTestId('root')
export const face = () => screen.getByTestId('face')
export const region = () => root().lastElementChild as HTMLElement
export const announced = () => (region().textContent ?? '').replace(/⁠/g, '')

export async function setState(state: string) {
  await act(async () => {
    await fireEvent.click(screen.getByTestId(`set-${state}`))
  })
}

export async function tick(milliseconds: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(milliseconds)
  })
}

/** Fakes the timers and the clock the announcements read. */
export function useAnnouncementTimers() {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] })
  onTestFinished(() => {
    vi.useRealTimers()
  })
}

export { setReducedMotion, stubReducedMotion } from '../neutral/media'
