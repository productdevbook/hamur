import { Cap } from "../../../ui/app/components/Cap.tsx"
import type { Framework, FrameworkId } from "../../data/frameworks.ts"

/** One key for each framework; `letters` writes and answers the letter that picks it. */
export function FrameworkCaps({
  list,
  value,
  letters,
  askId,
  other,
  onPick,
}: {
  list: readonly Framework[]
  value: FrameworkId
  letters?: boolean
  /** The element that asks what the keys answer, where the page has one. */
  askId?: string
  /** "Another one" in the page's language. */
  other?: string
  onPick: (id: FrameworkId) => void
}) {
  return (
    <div
      className="mv-caps"
      role="group"
      aria-label={askId ? undefined : "What your app runs on"}
      aria-labelledby={askId}
    >
      {list.map(({ id, key, name, last }) => (
        <Cap
          key={id}
          width={1}
          className="mv-cap"
          data-key={letters ? key : undefined}
          aria-pressed={id === value}
          aria-keyshortcuts={letters ? key : undefined}
          onClick={() => onPick(id)}
        >
          {letters && <b aria-hidden="true">{key}</b>}
          <span>{(last && other) || name}</span>
        </Cap>
      ))}
    </div>
  )
}
