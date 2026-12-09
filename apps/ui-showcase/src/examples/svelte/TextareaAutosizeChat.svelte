<script lang="ts">
  import { TextareaAutosize } from '@hamur/ui-svelte/textarea-autosize'
  import { play } from '../play'

  let messages = $state(['Is the build green?', 'Yes, all three browsers.'])
  let draft = $state('')
  let height = $state(0)
  let list = $state<HTMLUListElement | null>(null)
  const scrollDown = () => list?.scrollTo({ top: list.scrollHeight })
  function onHeightChange(next: number) {
    height = next
    scrollDown()
  }
  function send() {
    if (!draft.trim()) return
    messages = [...messages, draft]
    draft = ''
    requestAnimationFrame(scrollDown)
  }
</script>

<div class="stack">
  <div class="textarea-autosize-chat">
    <ul bind:this={list} class="textarea-autosize-chat-list" aria-label="Messages">
      {#each messages as message, index (index)}
        <li class="textarea-autosize-chat-message">{message}</li>
      {/each}
    </ul>
    <div class="textarea-autosize-chat-composer">
      <TextareaAutosize
        class="textarea-autosize"
        aria-label="Message"
        placeholder="Write a message"
        value={draft}
        maxRows={4}
        {...play('TextareaAutosize', {
          onValueChange: (next: string) => (draft = next),
          onHeightChange,
        })}
      />
      <button class="button" type="button" onclick={send}>Send</button>
    </div>
  </div>
  <p class="muted textarea-autosize-height">Composer height: {Math.round(height)} px</p>
</div>
