import {
  FRAMEWORKS,
  HOSTS,
  TARGETS,
  UI_LIBRARIES,
  frameworkOf,
  type FrameworkId,
  type HostId,
  type LibraryId,
  type UiId,
} from "./frameworks.ts"

export interface AppChoice {
  from: FrameworkId
  /** Where it goes live; the agent reads it from the repository without one. */
  host?: HostId
  /** Part by part, not the whole app at once. */
  parts?: boolean
  /** The library its screens are in, for a framework that takes several. */
  screens?: LibraryId
  /** It uses Nuxt UI. */
  nuxtUi?: boolean
}

export interface UiChoice {
  library: UiId
  to: LibraryId
}

export type Query = Record<string, unknown>

const pick = <T extends { id: string }>(list: readonly T[], value: unknown): T["id"] | undefined =>
  list.find((entry) => entry.id === value)?.id

/** The choices an address holds. What it does not know falls back, so an old link still answers. */
export function readAppChoice(query: Query, from?: FrameworkId): AppChoice {
  const framework = frameworkOf(from ?? pick(FRAMEWORKS, query.from) ?? FRAMEWORKS[0]!.id)
  if (framework.rules) return { from: framework.id }
  const host = pick(HOSTS, query.host)
  const screens = framework.choices?.find((id) => id === query.screens)
  return {
    from: framework.id,
    ...(host ? { host } : {}),
    ...(query.parts === "1" ? { parts: true } : {}),
    ...(screens ? { screens } : {}),
    ...(framework.id === "nuxt" && query["nuxt-ui"] === "1" ? { nuxtUi: true } : {}),
  }
}

export const readUiChoice = (query: Query, library?: UiId): UiChoice => ({
  library: library ?? pick(UI_LIBRARIES, query.library) ?? UI_LIBRARIES[0]!.id,
  to: pick(TARGETS, query.to) ?? TARGETS[0]!.id,
})

const address = (path: string, params: Record<string, string | false | undefined>): string => {
  const query = new URLSearchParams(Object.entries(params).filter((entry): entry is [string, string] => !!entry[1]))
  return query.size ? `${path}?${query}` : path
}

const appParams = (choice: AppChoice) => {
  const { host, parts, screens, nuxtUi } = readAppChoice(
    {
      host: choice.host,
      parts: choice.parts && "1",
      screens: choice.screens,
      "nuxt-ui": choice.nuxtUi && "1",
    },
    choice.from,
  )
  return { host, parts: parts && "1", screens, "nuxt-ui": nuxtUi && "1" }
}

/** The picker with these choices. */
export const pickerPath = (choice: AppChoice): string => address("/", { from: choice.from, ...appParams(choice) })

/** The framework's own page with these choices. */
export const frameworkPath = (choice: AppChoice): string => address(`/${choice.from}`, appParams(choice))

export const uiPath = (choice: UiChoice): string => address("/ui", { library: choice.library, to: choice.to })

/** The prompt alone, as plain text. */
export const appTextPath = (choice: AppChoice): string => address(`/prompts/${choice.from}.txt`, appParams(choice))

export const uiTextPath = (choice: UiChoice): string => address(`/prompts/${choice.library}.txt`, { to: choice.to })
