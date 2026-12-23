import { repoText } from "./repo.ts"

export const changelogSource = (): Promise<string> => repoText("CHANGELOG.md")
