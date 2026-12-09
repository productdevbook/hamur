import { createSignal, For } from 'solid-js'
import { TextareaAutosize } from '@hamur/ui-solid/textarea-autosize'
import { play } from '../play'

export default function TextareaAutosizeChatExample() {
  const [messages, setMessages] = createSignal(['Is the build green?', 'Yes, all three browsers.'])
  const [draft, setDraft] = createSignal('')
  const [height, setHeight] = createSignal(0)
  let list: HTMLUListElement | undefined
  const scrollDown = () => list?.scrollTo({ top: list.scrollHeight })
  function send() {
    if (!draft().trim()) return
    setMessages([...messages(), draft()])
    setDraft('')
    requestAnimationFrame(scrollDown)
  }
  return (
    <div class="stack">
      <div class="textarea-autosize-chat">
        <ul
          ref={(element) => (list = element)}
          class="textarea-autosize-chat-list"
          aria-label="Messages"
        >
          <For each={messages()}>
            {(message) => <li class="textarea-autosize-chat-message">{message}</li>}
          </For>
        </ul>
        <div class="textarea-autosize-chat-composer">
          <TextareaAutosize
            class="textarea-autosize"
            aria-label="Message"
            placeholder="Write a message"
            value={draft()}
            maxRows={4}
            {...play('TextareaAutosize', {
              onValueChange: (next: string) => setDraft(next),
              onHeightChange: (next: number) => {
                setHeight(next)
                scrollDown()
              },
            })}
          />
          <button class="button" type="button" onClick={send}>
            Send
          </button>
        </div>
      </div>
      <p class="muted textarea-autosize-height">Composer height: {Math.round(height())} px</p>
    </div>
  )
}
