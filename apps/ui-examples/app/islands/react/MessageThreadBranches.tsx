import * as React from 'react'
import { MessageThread } from '@hamur/ui-react/message-thread'

const question = 'How should we release the upload step?'
const initial = [
  'Ship it behind a flag, then turn it on for the team first and watch the error rate for a day.',
  'Release it in two parts: the new endpoint first, the form a week later.',
]
const next = 'Run both paths for a week and compare the results before the old one is removed.'
const asked = Date.UTC(2026, 2, 10, 9, 30)

export default function MessageThreadBranchesExample() {
  const [answers, setAnswers] = React.useState(initial)
  const [branch, setBranch] = React.useState(1)
  const [writing, setWriting] = React.useState<number | null>(null)
  const timer = React.useRef<ReturnType<typeof setInterval>>(undefined)
  React.useEffect(() => () => clearInterval(timer.current), [])

  function regenerate() {
    if (writing !== null) return
    const index = answers.length
    setAnswers([...answers, ''])
    setBranch(index)
    setWriting(index)
    const words = next.split(' ')
    let count = 0
    timer.current = setInterval(() => {
      count += 1
      setAnswers((current) =>
        current.map((text, at) => (at === index ? words.slice(0, count).join(' ') : text)),
      )
      if (count === words.length) {
        clearInterval(timer.current)
        setWriting(null)
      }
    }, 120)
  }

  return (
    <MessageThread.Root className="thread-box" locale="en-US" timeZone="UTC">
      <MessageThread.Viewport className="thread-view" aria-label="Assistant">
        <MessageThread.Content className="thread-content">
          <MessageThread.Message className="thread-message" messageId="question" own>
            <MessageThread.Author className="thread-author">You</MessageThread.Author>
            <MessageThread.Time className="thread-time" date={asked} />
            <MessageThread.Body className="thread-body">{question}</MessageThread.Body>
          </MessageThread.Message>
          <MessageThread.Message
            className="thread-message"
            messageId="answer"
            pending={writing === branch}
          >
            <MessageThread.Author className="thread-author">Assistant</MessageThread.Author>
            <MessageThread.Time className="thread-time" date={asked} />
            <MessageThread.Body className="thread-body">{answers[branch]}</MessageThread.Body>
            <div className="thread-actions">
              <MessageThread.Branches
                className="thread-branches"
                branch={branch}
                branchCount={answers.length}
                onBranchChange={setBranch}
              >
                <MessageThread.BranchPrevious className="thread-step">
                  ‹
                </MessageThread.BranchPrevious>
                <MessageThread.BranchCount />
                <MessageThread.BranchNext className="thread-step">›</MessageThread.BranchNext>
              </MessageThread.Branches>
              <button
                type="button"
                className="button"
                aria-disabled={writing !== null}
                onClick={regenerate}
              >
                Regenerate
              </button>
            </div>
          </MessageThread.Message>
        </MessageThread.Content>
      </MessageThread.Viewport>
      <MessageThread.JumpToEnd className="button thread-jump" />
      <MessageThread.Status />
    </MessageThread.Root>
  )
}
