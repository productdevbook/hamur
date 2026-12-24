import { createSignal } from "solid-js"

export default function EarlyTapsPage() {
  const [count, setCount] = createSignal(0)
  const [presses, setPresses] = createSignal(0)
  const [checked, setChecked] = createSignal(false)
  const [changes, setChanges] = createSignal(0)
  const [text, setText] = createSignal("")
  const [added, setAdded] = createSignal("-")
  const [pick, setPick] = createSignal("a")
  const [sent, setSent] = createSignal("-")
  const [sends, setSends] = createSignal(0)
  return (
    <main>
      <h1>Early taps</h1>
      <button id="count" type="button" onClick={() => setCount((n) => n + 1)}>
        <span id="count-label">Count</span>
      </button>
      <button id="press" type="button" onPointerDown={() => setPresses((n) => n + 1)}>
        Press
      </button>
      <label id="check-label">
        <input
          id="check"
          type="checkbox"
          checked={checked()}
          onChange={(e) => {
            setChecked(e.currentTarget.checked)
            setChanges((n) => n + 1)
          }}
        />
        Agree
      </label>
      <input id="text" aria-label="Text" value={text()} onInput={(e) => setText(e.currentTarget.value)} />
      <button id="add" type="button" onClick={() => setAdded(text() || "nothing")}>
        Add
      </button>
      <select id="pick" aria-label="Pick" value={pick()} onChange={(e) => setPick(e.currentTarget.value)}>
        <option value="a">a</option>
        <option value="b">b</option>
      </select>
      <form
        id="send"
        onSubmit={(e) => {
          e.preventDefault()
          setSent(String(new FormData(e.currentTarget).get("q")))
          setSends((n) => n + 1)
        }}
      >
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
      <a id="link" href="/about">
        About
      </a>
      <p id="out">{`count: ${count()}, presses: ${presses()}, checked: ${checked()}/${changes()}, text: ${text()}, added: ${added()}, pick: ${pick()}, sent: ${sent()}/${sends()}`}</p>
    </main>
  )
}
