export default function EarlyTaps(): string {
  return `<main id="early-taps">
<h1>Early taps</h1>
<button id="count" type="button"><span id="count-label">Count</span></button>
<button id="press" type="button">Press</button>
<label id="check-label"><input id="check" type="checkbox">Agree</label>
<input id="text" aria-label="Text">
<button id="add" type="button">Add</button>
<select id="pick" aria-label="Pick"><option value="a">a</option><option value="b">b</option></select>
<form id="send"><input id="q" name="q" aria-label="Query"><button id="send-button">Send</button></form>
<form id="native" action="/about"><button id="native-button">Go</button></form>
<details id="details"><summary id="summary">More</summary><p>Details</p></details>
<a id="link" href="/about">About</a>
<p id="out">count: 0, presses: 0, checked: false/0, text: , added: -, pick: a, sent: -/0</p>
</main>`
}
