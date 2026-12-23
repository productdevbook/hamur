import type { ReactNode } from "react"
import type { AppChoice } from "../../data/choices.ts"
import { HOSTS, choicesOf, frameworkOf, libraryOf, type HostId, type LibraryId } from "../../data/frameworks.ts"

/** The choices of a prompt besides the framework. */
export function AppOptions({
  choice,
  onChange,
  children,
}: {
  choice: AppChoice
  onChange: (choice: AppChoice) => void
  /** More at the end of the last line. */
  children?: ReactNode
}) {
  const framework = frameworkOf(choice.from)
  const { rules, library } = framework
  const choices = choicesOf(framework)
  return (
    <div className="mv-options">
      <label className="mv-field">
        <span>Goes live on</span>
        <select
          value={choice.host ?? ""}
          disabled={rules}
          onChange={(e) => onChange({ ...choice, host: (e.target.value || undefined) as HostId | undefined })}
        >
          <option value="">Same host as now</option>
          {HOSTS.map(({ id, name }) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
      </label>
      <div className="mv-field">
        <span aria-hidden="true">How much at once</span>
        <div className="mv-two" role="group" aria-label="How much at once">
          {[false, true].map((parts) => (
            <button
              key={String(parts)}
              type="button"
              disabled={rules}
              aria-pressed={!!choice.parts === parts}
              onClick={() => onChange({ ...choice, parts })}
            >
              {parts ? "Part by part" : "Whole app"}
            </button>
          ))}
        </div>
      </div>
      <div className="mv-screens">
        {choices.length > 0 ? (
          <label>
            <span>Screens are in</span>{" "}
            <select
              value={choice.screens ?? ""}
              onChange={(e) => onChange({ ...choice, screens: (e.target.value || undefined) as LibraryId | undefined })}
            >
              <option value="">{framework.mixed ? "the library most use" : "whatever the code says"}</option>
              {choices.map(({ id, name }) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <span>
            {rules ? (
              "Screens and host stay as they are."
            ) : library ? (
              <>
                Screens stay in <b>{libraryOf(library).name}</b>
              </>
            ) : (
              "Screens: the agent reads them from the code"
            )}
          </span>
        )}
        {framework.id === "nuxt" && (
          <button
            type="button"
            className="mv-toggle"
            aria-pressed={!!choice.nuxtUi}
            onClick={() => onChange({ ...choice, nuxtUi: !choice.nuxtUi })}
          >
            It uses Nuxt UI
          </button>
        )}
        {children}
      </div>
    </div>
  )
}
