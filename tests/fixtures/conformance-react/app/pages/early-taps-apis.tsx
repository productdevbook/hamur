import { useRef, useState } from "react"

/** What each browser API that asks for the visitor's own tap answered, once per call. */
export default function EarlyTapsApisPage() {
  const [answers, setAnswers] = useState<string[]>([])
  const file = useRef<HTMLInputElement>(null)
  const ask = (name: string, call: () => unknown) => async () => {
    let answer = "done"
    try {
      if ((await call()) === null) answer = "null"
    } catch (error) {
      answer = (error as Error).name
    }
    setAnswers((all) => [...all, `${name} ${answer}`])
  }
  return (
    <main>
      <h1>Early taps APIs</h1>
      <button id="copy" type="button" onClick={ask("copy", () => navigator.clipboard.writeText("copied"))}>
        Copy
      </button>
      <button id="open" type="button" onClick={ask("open", () => window.open("/about", "early"))}>
        Open
      </button>
      <button id="picker" type="button" onClick={ask("picker", () => file.current!.showPicker())}>
        Picker
      </button>
      <input id="file" ref={file} type="file" aria-label="File" />
      <p id="out">{answers.join(", ")}</p>
    </main>
  )
}
