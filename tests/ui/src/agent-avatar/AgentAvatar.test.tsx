import { afterEach, describe, expect, it, vi } from 'vitest'
import { createRenderer } from '#test-utils'
import { screen } from '@mui/internal-test-utils'
import {
  Basic,
  Decorative,
  Named,
  Switch,
  announced,
  face,
  region,
  root,
  setReducedMotion,
  setState,
  stubReducedMotion,
  tick,
  useAnnouncementTimers,
} from './fixtures'

/**
 * The behavior tests of AgentAvatar. Upstream has no such component, so this file is the spec: it
 * is written once in the neutral form and runs on every adapter and on the React mirror.
 */

describe('<AgentAvatar />', () => {
  const { render, renderToString } = createRenderer()

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  describe('Root', () => {
    it('renders a div with role="img" named by the agent and its state', async () => {
      await render(<Named rootProps={{ state: 'thinking' }} />)

      expect(root().tagName).toBe('DIV')
      expect(root()).toHaveAttribute('role', 'img')
      expect(root()).toHaveAttribute('aria-label', 'Researcher is thinking')
      expect(screen.getByRole('img', { name: 'Researcher is thinking' })).toBe(root())
    })

    it('names the agent "Agent" when it has no name', async () => {
      await render(<Basic rootProps={{ state: 'working' }} />)

      expect(root()).toHaveAttribute('aria-label', 'Agent is working')
    })

    it('writes data-state and data-motion', async () => {
      await render(<Basic rootProps={{ state: 'listening' }} />)

      expect(root()).toHaveAttribute('data-state', 'listening')
      expect(root()).toHaveAttribute('data-motion', 'full')
      expect(root()).not.toHaveAttribute('data-decorative')
    })

    it('says what the labels say, with {name} replaced', async () => {
      await render(
        <Basic
          rootProps={{
            name: 'Ada',
            state: 'idle',
            labels: { idle: 'Waiting for {name}' },
          }}
        />,
      )

      expect(root()).toHaveAttribute('aria-label', 'Waiting for Ada')
    })

    it('names a state of its own from its label', async () => {
      await render(
        <Basic rootProps={{ state: 'reviewing', labels: { reviewing: '{name} is reviewing' } }} />,
      )

      expect(root()).toHaveAttribute('aria-label', 'Agent is reviewing')
      expect(root()).toHaveAttribute('data-state', 'reviewing')
    })

    it('keeps an author aria-label over its own', async () => {
      await render(<Named rootProps={{ 'aria-label': 'Research assistant' }} />)

      expect(root()).toHaveAttribute('aria-label', 'Research assistant')
    })

    it('follows the state', async () => {
      await render(<Switch states={['idle', 'error']} rootProps={{ name: 'Ada' }} />)

      expect(root()).toHaveAttribute('aria-label', 'Ada is idle')
      await setState('error')

      expect(root()).toHaveAttribute('data-state', 'error')
      expect(root()).toHaveAttribute('aria-label', 'Ada had an error')
    })
  })

  describe('Face', () => {
    it('renders a canvas hidden from assistive technology', async () => {
      await render(<Basic />)

      expect(face().tagName).toBe('CANVAS')
      expect(face()).toHaveAttribute('aria-hidden', 'true')
      expect(face()).not.toHaveAttribute('role')
      expect(face().parentElement).toBe(root())
    })

    it('writes data-state and data-motion', async () => {
      await render(<Basic rootProps={{ state: 'done' }} />)

      expect(face()).toHaveAttribute('data-state', 'done')
      expect(face()).toHaveAttribute('data-motion', 'full')
    })
  })

  describe('status region', () => {
    it('is the Root’s last child: a polite, atomic status, empty', async () => {
      await render(<Basic />)

      expect(root().querySelectorAll('[role="status"]')).toHaveLength(1)
      expect(region()).toBe(root().querySelector('[role="status"]'))
      expect(region()).not.toBe(face())
      expect(region()).toHaveAttribute('aria-live', 'polite')
      expect(region()).toHaveAttribute('aria-atomic', 'true')
      expect(region().textContent).toBe('')
    })

    it('stays empty at mount whatever the state is', async () => {
      useAnnouncementTimers()
      await render(<Basic rootProps={{ state: 'error' }} />)
      await tick(5000)

      expect(announced()).toBe('')
    })
  })

  describe('decorative', () => {
    it('has no role, no name and is hidden from assistive technology', async () => {
      await render(<Decorative rootProps={{ name: 'Researcher' }} />)

      expect(root()).not.toHaveAttribute('role')
      expect(root()).not.toHaveAttribute('aria-label')
      expect(root()).toHaveAttribute('aria-hidden', 'true')
      expect(root()).toHaveAttribute('data-decorative')
      expect(screen.queryByRole('img')).toBeNull()
    })

    it('has no status role and a hidden region', async () => {
      await render(<Decorative />)

      expect(root().querySelector('[role="status"]')).toBeNull()
      expect(region()).not.toHaveAttribute('role')
      expect(region()).not.toHaveAttribute('aria-live')
      expect(region()).toHaveAttribute('aria-hidden', 'true')
      expect(region()).toHaveAttribute('hidden')
    })

    it('says nothing when the state changes', async () => {
      useAnnouncementTimers()
      await render(<Switch states={['idle', 'error']} rootProps={{ decorative: true }} />)
      await setState('error')
      await tick(5000)

      expect(announced()).toBe('')
    })
  })

  describe('announcements', () => {
    it('says a new state once it has held for the delay', async () => {
      useAnnouncementTimers()
      await render(<Switch states={['idle', 'thinking']} rootProps={{ name: 'Ada' }} />)
      await setState('thinking')

      await tick(999)
      expect(announced()).toBe('')
      await tick(1)
      expect(announced()).toBe('Ada is thinking')
    })

    it('uses announceDelay', async () => {
      useAnnouncementTimers()
      await render(<Switch states={['idle', 'working']} rootProps={{ announceDelay: 200 }} />)
      await setState('working')

      await tick(199)
      expect(announced()).toBe('')
      await tick(1)
      expect(announced()).toBe('Agent is working')
    })

    it('says nothing for a change and its undo inside the delay', async () => {
      useAnnouncementTimers()
      await render(<Switch states={['idle', 'thinking', 'working']} />)
      await setState('thinking')
      await tick(1000)
      expect(announced()).toBe('Agent is thinking')

      await setState('working')
      await tick(400)
      await setState('thinking')
      await tick(5000)
      expect(announced()).toBe('Agent is thinking')
    })

    it.each([
      { state: 'done', text: 'Agent is done' },
      { state: 'error', text: 'Agent had an error' },
    ])('says $state at once', async ({ state, text }) => {
      useAnnouncementTimers()
      await render(<Switch states={['idle', state]} />)
      await setState(state)

      expect(announced()).toBe(text)
    })

    it('says nothing when announce is false', async () => {
      useAnnouncementTimers()
      await render(<Switch states={['idle', 'error']} rootProps={{ announce: false }} />)
      await setState('error')
      await tick(5000)

      expect(announced()).toBe('')
    })

    it('writes the same text again when two states share it', async () => {
      useAnnouncementTimers()
      await render(
        <Switch
          states={['idle', 'error', 'done']}
          rootProps={{ labels: { error: 'Finished', done: 'Finished' } }}
        />,
      )
      await setState('error')
      expect(region().textContent).toBe('Finished')
      await setState('done')

      expect(announced()).toBe('Finished')
      expect(region().textContent).not.toBe('Finished')
    })
  })

  describe('motion', () => {
    it('is still at speed 0', async () => {
      await render(<Basic rootProps={{ speed: 0 }} />)

      expect(root()).toHaveAttribute('data-motion', 'still')
      expect(face()).toHaveAttribute('data-motion', 'still')
    })

    it.each(['full', 'calm', 'still'])('keeps motion="%s" under reduced motion', async (motion) => {
      stubReducedMotion(true)
      await render(<Basic rootProps={{ motion }} />)

      expect(root()).toHaveAttribute('data-motion', motion)
    })

    it('is calm under reduced motion at mount, in auto', async () => {
      stubReducedMotion(true)
      await render(<Basic />)

      expect(root()).toHaveAttribute('data-motion', 'calm')
      expect(face()).toHaveAttribute('data-motion', 'calm')
    })

    it('follows the reduced motion setting while mounted', async () => {
      stubReducedMotion(false)
      await render(<Basic />)
      expect(root()).toHaveAttribute('data-motion', 'full')

      await setReducedMotion(true)
      expect(root()).toHaveAttribute('data-motion', 'calm')
      expect(face()).toHaveAttribute('data-motion', 'calm')

      await setReducedMotion(false)
      expect(root()).toHaveAttribute('data-motion', 'full')
    })

    it('ignores the reduced motion setting for an explicit motion', async () => {
      stubReducedMotion(false)
      await render(<Basic rootProps={{ motion: 'full' }} />)

      await setReducedMotion(true)
      expect(root()).toHaveAttribute('data-motion', 'full')
    })
  })

  describe('server rendering', () => {
    it('renders the Root, the Face and the empty status region', async () => {
      const { container } = await renderToString(<Named rootProps={{ state: 'thinking' }} />)
      const server = (testId: string) =>
        container.querySelector<HTMLElement>(`[data-testid="${testId}"]`)!

      expect(server('root')).toHaveAttribute('role', 'img')
      expect(server('root')).toHaveAttribute('aria-label', 'Researcher is thinking')
      expect(server('root')).toHaveAttribute('data-state', 'thinking')
      expect(server('root')).toHaveAttribute('data-motion', 'full')
      expect(server('face').tagName).toBe('CANVAS')
      expect(server('face')).toHaveAttribute('aria-hidden', 'true')
      const status = server('root').lastElementChild!
      expect(status).toHaveAttribute('role', 'status')
      expect(status).toHaveAttribute('aria-live', 'polite')
      expect(status.textContent).toBe('')
    })

    it('renders a decorative avatar without role and with a hidden region', async () => {
      const { container } = await renderToString(<Decorative />)
      const server = container.querySelector<HTMLElement>('[data-testid="root"]')!

      expect(server).not.toHaveAttribute('role')
      expect(server).toHaveAttribute('aria-hidden', 'true')
      expect(server.querySelector('[role="status"]')).toBeNull()
      expect(server.lastElementChild).toHaveAttribute('hidden')
    })
  })
})
