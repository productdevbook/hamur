import { Cap } from "../../../ui/app/components/Cap.tsx"
import type { Framework, FrameworkId } from "../../data/frameworks.ts"

/** One key for each framework; `letters` writes and answers the letter that picks it. */
export function FrameworkCaps({
  list,
  value,
  letters,
  onPick,
}: {
  list: readonly Framework[]
  value: FrameworkId
  letters?: boolean
  onPick: (id: FrameworkId) => void
}) {
  return (
    <div className="mv-caps" role="group" aria-label="What your app runs on">
      {list.map(({ id, key, name }) => (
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
          <span>{name}</span>
        </Cap>
      ))}
    </div>
  )
}
