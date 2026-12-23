import { useEffect, useRef, useState, type ReactNode } from "react"
import { CopyButton } from "../../../ui/app/components/parts.tsx"

/** More changed lines than this is another prompt, not a change of one. */
const FEW = 7

const WORDS = { label: "The prompt", copy: "Copy the prompt", done: "Copied", said: "Prompt copied" }

/**
 * A prompt with its copy button. When a choice changes a few lines of it, those lines are marked and
 * come into view; another `subject` starts at the top.
 */
export function PromptPane({
  subject,
  text,
  title,
  facts,
  letter,
  words = WORDS,
  children,
}: {
  /** What the prompt is about: the framework or the library. */
  subject: string
  text: string
  title?: string
  facts?: string
  /** The key that copies it. */
  letter?: string
  words?: typeof WORDS
  /** The links beside the copy button. */
  children?: ReactNode
}) {
  const lines = text.split("\n")
  const [shown, setShown] = useState({ subject, text, changed: [] as string[] })
  if (shown.text !== text || shown.subject !== subject) {
    const before = shown.text.split("\n")
    const changed = shown.subject === subject ? lines.filter((line) => line.trim() && !before.includes(line)) : []
    setShown({ subject, text, changed: changed.length < FEW ? changed : [] })
  }
  const pane = useRef<HTMLPreElement>(null)
  useEffect(() => {
    const element = pane.current
    if (!element) return
    const line = element.querySelector<HTMLElement>("[data-changed]")
    element.scrollTop = line ? Math.max(0, line.offsetTop - element.offsetTop - 60) : 0
  }, [shown])
  return (
    <div className="mv-pane">
      {title && (
        <div className="mv-bar" aria-live="polite">
          <h2>{title}</h2>
          <p>{facts}</p>
        </div>
      )}
      <pre ref={pane} tabIndex={0} role="region" lang="en" aria-label={words.label}>
        <code>
          {lines.map((line, i) => (
            <span
              key={i}
              data-changed={shown.changed.includes(line) ? "" : undefined}
              data-address={line.includes("https://") ? "" : undefined}
            >
              {line}
              {i < lines.length - 1 && "\n"}
            </span>
          ))}
        </code>
      </pre>
      <div className="mv-foot">
        <CopyButton
          text={text}
          said={words.said}
          done={words.done}
          className="u-cap mv-copy"
          style={{ width: "auto" }}
          data-lit=""
          data-key={letter}
          aria-keyshortcuts={letter}
        >
          {letter && <b aria-hidden="true">{letter}</b>}
          <span>{words.copy}</span>
        </CopyButton>
        {children}
      </div>
    </div>
  )
}
