<script lang="ts">
  let count = $state(0)
  let presses = $state(0)
  let checked = $state(false)
  let changes = $state(0)
  let text = $state("")
  let added = $state("-")
  let pick = $state("a")
  let sent = $state("-")
  let sends = $state(0)
  function send(event: SubmitEvent) {
    event.preventDefault()
    sent = String(new FormData(event.currentTarget as HTMLFormElement).get("q"))
    sends++
  }
</script>

<main>
  <h1>Early taps</h1>
  <button id="count" type="button" onclick={() => count++}><span id="count-label">Count</span></button>
  <button id="press" type="button" onpointerdown={() => presses++}>Press</button>
  <label id="check-label"><input id="check" type="checkbox" bind:checked onchange={() => changes++} />Agree</label>
  <input id="text" aria-label="Text" bind:value={text} />
  <button id="add" type="button" onclick={() => (added = text || "nothing")}>Add</button>
  <select id="pick" aria-label="Pick" bind:value={pick}>
    <option value="a">a</option>
    <option value="b">b</option>
  </select>
  <form id="send" onsubmit={send}>
    <input id="q" name="q" aria-label="Query" />
    <button id="send-button">Send</button>
  </form>
  <form id="native" action="/about">
    <button id="native-button">Go</button>
  </form>
  <details id="details">
    <summary id="summary">More</summary>
    <p>Details</p>
  </details>
  <a id="link" href="/about">About</a>
  <p id="out"
    >count: {count}, presses: {presses}, checked: {checked}/{changes}, text: {text}, added: {added}, pick: {pick}, sent: {sent}/{sends}</p
  >
</main>
