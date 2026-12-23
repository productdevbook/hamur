<script lang="ts">
  import { onDestroy, tick } from 'svelte'
  import { Log } from '@hamur/ui-svelte/log'

  const requests = ['GET /', 'GET /assets/app.js', 'POST /api/session', 'GET /api/projects']
  const lines = Array.from({ length: 60 }, (_, index) => {
    const status = index % 11 === 10 ? 500 : index % 7 === 6 ? 404 : 200
    return `${requests[index % requests.length]} ${status} in ${8 + ((index * 13) % 90)} ms`
  })

  function highlight(root: Element | null, query: string) {
    const ranges: Range[] = []
    const needle = query.trim().toLowerCase()
    if (root && needle) {
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const text = node.textContent!.toLowerCase()
        for (let at = text.indexOf(needle); at >= 0; at = text.indexOf(needle, at + needle.length)) {
          const found = new Range()
          found.setStart(node, at)
          found.setEnd(node, at + needle.length)
          ranges.push(found)
        }
      }
    }
    CSS.highlights?.set('log-search', new Highlight(...ranges))
    return ranges.length
  }

  let matches = $state(0)
  let box: HTMLElement
  async function search(query: string) {
    await tick()
    matches = highlight(box, query)
  }
  onDestroy(() => globalThis.CSS?.highlights?.delete('log-search'))
</script>

<div class="stack">
  <input
    type="search"
    class="log-input"
    aria-label="Highlight"
    placeholder="Highlight, for example 500"
    oninput={(event) => search(event.currentTarget.value)}
  />
  <div bind:this={box}>
    <Log.Root class="log-box" announce="count">
      <Log.Viewport class="log-viewport log-mono log-numbered" aria-label="Server requests">
        <Log.Content>
          {#each lines as line, index (index)}
            <Log.Item class="log-line">{line}</Log.Item>
          {/each}
        </Log.Content>
      </Log.Viewport>
      <Log.JumpToEnd class="button log-jump" />
      <Log.Status />
    </Log.Root>
  </div>
  <p class="muted">{matches} matches</p>
</div>
