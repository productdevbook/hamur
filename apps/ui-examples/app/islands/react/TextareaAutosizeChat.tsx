import * as React from 'react'
import { TextareaAutosize } from '@hamur/ui-react/textarea-autosize'
import { play } from './_play'

export default function TextareaAutosizeChatExample() {
  const [messages, setMessages] = React.useState([
    'Is the build green?',
    'Yes, all three browsers.',
  ])
  const [draft, setDraft] = React.useState('')
  const [height, setHeight] = React.useState(0)
  const list = React.useRef<HTMLUListElement>(null)
  const scrollDown = () => list.current?.scrollTo({ top: list.current.scrollHeight })
  function send() {
    if (!draft.trim()) return
    setMessages([...messages, draft])
    setDraft('')
    requestAnimationFrame(scrollDown)
  }
  return (
    <div className="stack">
      <div className="textarea-autosize-chat">
        <ul ref={list} className="textarea-autosize-chat-list" aria-label="Messages">
          {messages.map((message, index) => (
            <li key={index} className="textarea-autosize-chat-message">
              {message}
            </li>
          ))}
        </ul>
        <div className="textarea-autosize-chat-composer">
          <TextareaAutosize
            className="textarea-autosize"
            aria-label="Message"
            placeholder="Write a message"
            value={draft}
            maxRows={4}
            {...play('TextareaAutosize', {
              onValueChange: (next: string) => setDraft(next),
              onHeightChange: (next: number) => {
                setHeight(next)
                scrollDown()
              },
            })}
          />
          <button className="button" type="button" onClick={send}>
            Send
          </button>
        </div>
      </div>
      <p className="muted textarea-autosize-height">Composer height: {Math.round(height)} px</p>
    </div>
  )
}
