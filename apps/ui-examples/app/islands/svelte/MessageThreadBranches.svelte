<script lang="ts">
  import { onDestroy } from 'svelte'
  import { MessageThread } from '@hamur/ui-svelte/message-thread'

  const question = 'How should we release the upload step?'
  const initial = [
    'Ship it behind a flag, then turn it on for the team first and watch the error rate for a day.',
    'Release it in two parts: the new endpoint first, the form a week later.',
  ]
  const next = 'Run both paths for a week and compare the results before the old one is removed.'
  const asked = Date.UTC(2026, 2, 10, 9, 30)

  let answers = $state(initial)
  let branch = $state(1)
  let writing = $state<number | null>(null)
  let timer: ReturnType<typeof setInterval> | undefined
  onDestroy(() => clearInterval(timer))

  function regenerate() {
    if (writing !== null) return
    const index = answers.length
    answers = [...answers, '']
    branch = index
    writing = index
    const words = next.split(' ')
    let count = 0
    timer = setInterval(() => {
      count += 1
      answers = answers.map((text, at) => (at === index ? words.slice(0, count).join(' ') : text))
      if (count === words.length) {
        clearInterval(timer)
        writing = null
      }
    }, 120)
  }
</script>

<MessageThread.Root class="thread-box" locale="en-US" timeZone="UTC">
  <MessageThread.Viewport class="thread-view" aria-label="Assistant">
    <MessageThread.Content class="thread-content">
      <MessageThread.Message class="thread-message" messageId="question" own>
        <MessageThread.Author class="thread-author">You</MessageThread.Author>
        <MessageThread.Time class="thread-time" date={asked} />
        <MessageThread.Body class="thread-body">{question}</MessageThread.Body>
      </MessageThread.Message>
      <MessageThread.Message class="thread-message" messageId="answer" pending={writing === branch}>
        <MessageThread.Author class="thread-author">Assistant</MessageThread.Author>
        <MessageThread.Time class="thread-time" date={asked} />
        <MessageThread.Body class="thread-body">{answers[branch]}</MessageThread.Body>
        <div class="thread-actions">
          <MessageThread.Branches
            class="thread-branches"
            {branch}
            branchCount={answers.length}
            onBranchChange={(value: number) => (branch = value)}
          >
            <MessageThread.BranchPrevious class="thread-step">‹</MessageThread.BranchPrevious>
            <MessageThread.BranchCount />
            <MessageThread.BranchNext class="thread-step">›</MessageThread.BranchNext>
          </MessageThread.Branches>
          <button type="button" class="button" aria-disabled={writing !== null} onclick={regenerate}>
            Regenerate
          </button>
        </div>
      </MessageThread.Message>
    </MessageThread.Content>
  </MessageThread.Viewport>
  <MessageThread.JumpToEnd class="button thread-jump" />
  <MessageThread.Status />
</MessageThread.Root>
