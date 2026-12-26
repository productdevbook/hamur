import { composingKey } from '../neutral/composingKey'
import * as React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { createRenderer } from '#test-utils'
import { FileUpload } from '@base-ui/react/file-upload'
// Loading any action component sets React's action scope for the page, as the docs site does.
import '@base-ui/react/button'
import { PromptInput } from '@base-ui/react/prompt-input'
import { act, fireEvent } from '@mui/internal-test-utils'
import { Prompt, byId, caret, input, key, reasons, status, typeText } from './fixtures'

function Attachments(props: { onSubmit: (...args: any[]) => void; onValueChange: () => void }) {
  return (
    <PromptInput.Root data-testid="root" onSubmit={props.onSubmit}>
      <FileUpload.Root multiple onValueChange={props.onValueChange}>
        <FileUpload.Trigger>Attach</FileUpload.Trigger>
        <PromptInput.Input aria-label="Message" data-testid="input" />
      </FileUpload.Root>
      <PromptInput.Submit data-testid="submit" />
    </PromptInput.Root>
  )
}

async function paste(target: HTMLElement, file: File, text: string) {
  const event = new Event('paste', { bubbles: true, cancelable: true })
  Object.defineProperty(event, 'clipboardData', {
    value: {
      types: ['Files', 'text/plain'],
      files: [file],
      items: [
        { kind: 'file', type: file.type, getAsFile: () => file },
        { kind: 'string', type: 'text/plain', getAsFile: () => null },
      ],
      getData: (type: string) => (type === 'text/plain' ? text : ''),
    },
  })
  await act(async () => {
    target.focus()
    fireEvent(target, event)
  })
  return event
}

/**
 * PromptInput: the markup and names, the keys that send, the stop, the history and the server
 * render. The decision of `docs/design/log/prompt-input-research.md`.
 */
describe('PromptInput', () => {
  const { render, renderToString } = createRenderer()

  describe('markup', () => {
    it('renders a form with a textarea named message and a Submit named by its label', async () => {
      await render(<Prompt />)
      expect(byId('root').tagName).toBe('FORM')
      expect(byId('root')).toHaveAttribute('data-status', 'ready')
      expect(byId('root')).toHaveAttribute('data-empty')
      expect(input().tagName).toBe('TEXTAREA')
      expect(input()).toHaveAttribute('name', 'message')
      expect(input()).toHaveAttribute('enterkeyhint', 'send')
      expect(byId('submit')).toHaveAttribute('type', 'submit')
      expect(byId('submit')).toHaveAttribute('aria-label', 'Send message')
      expect(byId('submit')).toHaveAttribute('aria-disabled', 'true')
      expect(byId('submit')).not.toHaveAttribute('disabled')
      expect(status()).toHaveAttribute('aria-live', 'polite')
    })

    it('describes the Input by the keys that send', async () => {
      await render(<Prompt />)
      const ids = input().getAttribute('aria-describedby')!.split(/\s+/)
      const hint = ids.map((id) => document.getElementById(id)).find(Boolean)
      expect(hint).toHaveTextContent('Press Enter to send, Shift+Enter for a new line')
    })

    it('describes the modifier keys in mod-enter mode and nothing in none mode', async () => {
      const { unmount } = await render(<Prompt rootProps={{ submitMode: 'mod-enter' }} />)
      const id = input().getAttribute('aria-describedby')!
      expect(document.getElementById(id)!.textContent).toMatch(
        /^Press (Control|Command)\+Enter to send$/,
      )
      expect(input()).toHaveAttribute('enterkeyhint', 'enter')
      unmount()
      await render(<Prompt rootProps={{ submitMode: 'none' }} />)
      expect(input()).not.toHaveAttribute('aria-describedby')
    })

    it('enables the Submit once there is text', async () => {
      await render(<Prompt />)
      await typeText(input(), 'Hello')
      expect(byId('submit')).not.toHaveAttribute('aria-disabled')
      expect(byId('root')).not.toHaveAttribute('data-empty')
    })
  })

  describe('sending', () => {
    it('sends on Enter, clears the field and announces it', async () => {
      const onSubmit = vi.fn()
      await render(<Prompt rootProps={{ onSubmit }} />)
      await typeText(input(), 'Hello')
      expect(await key(input(), 'Enter')).toBe(false)
      expect(onSubmit).toHaveBeenCalledTimes(1)
      expect(onSubmit.mock.calls[0]![0]).toEqual({ text: 'Hello', files: [] })
      expect(reasons(onSubmit)).toEqual(['keyboard'])
      expect(input().value).toBe('')
      expect(status()).toHaveTextContent('Message sent')
    })

    it('sends on a press of the Submit', async () => {
      const onSubmit = vi.fn()
      const { user } = await render(<Prompt rootProps={{ onSubmit }} />)
      await typeText(input(), 'Hello')
      await user.click(byId('submit'))
      expect(onSubmit).toHaveBeenCalledTimes(1)
      expect(reasons(onSubmit)).toEqual(['submit-press'])
    })

    it('breaks the line on Shift+Enter and does not send an empty message', async () => {
      const onSubmit = vi.fn()
      await render(<Prompt rootProps={{ onSubmit }} />)
      expect(await key(input(), 'Enter')).toBe(false)
      await typeText(input(), 'Hello')
      expect(await key(input(), 'Enter', { shiftKey: true })).toBe(true)
      expect(onSubmit).not.toHaveBeenCalled()
    })

    it('does not send while an IME composes', async () => {
      const onSubmit = vi.fn()
      await render(<Prompt rootProps={{ onSubmit }} />)
      await typeText(input(), 'Hello')
      expect(composingKey(input(), 'Enter')).toBe(true)
      expect(await key(input(), 'Enter', { keyCode: 229 })).toBe(true)
      expect(onSubmit).not.toHaveBeenCalled()
    })

    it('keeps the draft when onSubmit cancels', async () => {
      await render(
        <Prompt
          rootProps={{ onSubmit: (_: unknown, details: { cancel(): void }) => details.cancel() }}
        />,
      )
      await typeText(input(), 'Hello')
      await key(input(), 'Enter')
      expect(input().value).toBe('Hello')
    })

    it('blocks Enter without sending while the Submit is disabled', async () => {
      const onSubmit = vi.fn()
      await render(<Prompt rootProps={{ onSubmit }} submitProps={{ disabled: true }} />)
      await typeText(input(), 'Hello')
      expect(await key(input(), 'Enter')).toBe(false)
      expect(onSubmit).not.toHaveBeenCalled()
      expect(byId('submit')).toHaveAttribute('aria-disabled', 'true')
    })
  })

  describe('stop', () => {
    it('turns the Submit into a stop button while streaming and stops on a press', async () => {
      const onStop = vi.fn()
      const { user } = await render(<Prompt rootProps={{ status: 'streaming', onStop }} />)
      expect(byId('submit')).toHaveAttribute('data-action', 'stop')
      expect(byId('submit')).toHaveAttribute('type', 'button')
      expect(byId('submit')).toHaveAttribute('aria-label', 'Stop response')
      await user.click(byId('submit'))
      expect(onStop).toHaveBeenCalledTimes(1)
      expect(reasons(onStop, 0)).toEqual(['cancel-press'])
      expect(status()).toHaveTextContent('Stopped')
    })

    it('stops on Escape only with stopOnEscape', async () => {
      const onStop = vi.fn()
      const { setProps } = await render(<Prompt rootProps={{ status: 'streaming', onStop }} />)
      expect(await key(input(), 'Escape')).toBe(true)
      expect(onStop).not.toHaveBeenCalled()
      await setProps({ rootProps: { status: 'streaming', onStop, stopOnEscape: true } })
      expect(await key(input(), 'Escape')).toBe(false)
      expect(reasons(onStop, 0)).toEqual(['escape-key'])
    })
  })

  describe('history', () => {
    it('recalls earlier messages with ArrowUp at the start and the draft with ArrowDown', async () => {
      await render(<Prompt rootProps={{ history: ['first', 'second'] }} />)
      await typeText(input(), 'draft')
      await caret(input(), 0)
      expect(await key(input(), 'ArrowUp')).toBe(false)
      expect(input().value).toBe('second')
      expect(status()).toHaveTextContent('Earlier message 1 of 2')
      await caret(input(), input().value.length)
      expect(await key(input(), 'ArrowDown')).toBe(false)
      expect(input().value).toBe('draft')
    })

    it('leaves ArrowUp to the field when the caret is not at the start', async () => {
      await render(<Prompt rootProps={{ history: ['first'] }} />)
      await typeText(input(), 'draft')
      expect(await key(input(), 'ArrowUp')).toBe(true)
      expect(input().value).toBe('draft')
    })
  })

  describe('submitAction', () => {
    it('is submitted while the action runs and puts the text back when it fails', async () => {
      let fail!: (error: Error) => void
      const onActionError = vi.fn()
      const submitAction = () =>
        new Promise((_, reject) => {
          fail = reject
        })
      await render(<Prompt rootProps={{ submitAction, onActionError }} />)
      await typeText(input(), 'Hello')
      await key(input(), 'Enter')
      expect(byId('root')).toHaveAttribute('data-status', 'submitted')
      expect(byId('submit')).toHaveAttribute('data-action', 'stop')
      await act(async () => {
        fail(new Error('offline'))
      })
      expect(onActionError).toHaveBeenCalledTimes(1)
      expect(byId('root')).toHaveAttribute('data-status', 'error')
      expect(input().value).toBe('Hello')
    })

    it('shows what the app writes inside the action while the action is still pending', async () => {
      let finish!: () => void
      const reply = new Promise<void>((resolve) => {
        finish = resolve
      })
      function Chat() {
        const [messages, setMessages] = React.useState<string[]>([])
        return (
          <div>
            <p data-testid="messages">{messages.join(' ')}</p>
            <Prompt
              rootProps={{
                submitAction: async (message: { text: string }) => {
                  setMessages((current) => [...current, message.text])
                  await reply
                },
              }}
            />
          </div>
        )
      }
      await render(<Chat />)
      await typeText(input(), 'Hello')
      expect(byId('messages').textContent).toBe('')
      await key(input(), 'Enter')
      expect(byId('root')).toHaveAttribute('data-status', 'submitted')
      expect(byId('messages').textContent).toBe('Hello')
      await act(async () => {
        finish()
      })
      expect(byId('root')).toHaveAttribute('data-status', 'ready')
    })
  })

  describe('File Upload inside the Root', () => {
    it('leaves a paste of text and a picture of it to the Input and sends no file', async () => {
      const onSubmit = vi.fn()
      const onValueChange = vi.fn()
      await render(<Attachments onSubmit={onSubmit} onValueChange={onValueChange} />)
      const picture = new File(['png'], 'image.png', { type: 'image/png' })
      const event = await paste(input(), picture, 'Q1\t1200\nQ2\t1350')
      expect(event.defaultPrevented).toBe(false)
      expect(onValueChange).not.toHaveBeenCalled()
      await typeText(input(), 'Q1\t1200\nQ2\t1350')
      await key(input(), 'Enter')
      expect(onSubmit).toHaveBeenCalledTimes(1)
      expect(onSubmit.mock.calls[0][0]).toEqual({ text: 'Q1\t1200\nQ2\t1350', files: [] })
    })

    it('attaches a pasted file whose text is only its name, and sends it', async () => {
      const onSubmit = vi.fn()
      const onValueChange = vi.fn()
      await render(<Attachments onSubmit={onSubmit} onValueChange={onValueChange} />)
      const picture = new File(['png'], 'image.png', { type: 'image/png' })
      const event = await paste(input(), picture, 'image.png')
      expect(event.defaultPrevented).toBe(true)
      expect(onValueChange.mock.calls[0][0]).toEqual([picture])
      await typeText(input(), 'See this')
      await key(input(), 'Enter')
      expect(onSubmit.mock.calls[0][0]).toEqual({ text: 'See this', files: [picture] })
    })
  })

  describe('server render', () => {
    it('renders the key description the Input points to', async () => {
      const { container } = await renderToString(<Prompt />)
      const textarea = container.querySelector('textarea')!
      const ids = textarea.getAttribute('aria-describedby')!.split(/\s+/)
      for (const id of ids) expect(container.querySelector(`[id="${id}"]`)).not.toBe(null)
      expect(container.querySelector('[role="status"]')).not.toBe(null)
    })
  })
})
