import { dirname, join } from "node:path"

// The docs app is also built from a copy outside apps/web (versions.slow.test.ts), where only the package specifier resolves.
const hamurSrc = dirname(Bun.resolveSync("hamur", import.meta.dir))

export const changelogSource = (): Promise<string> => Bun.file(join(hamurSrc, "../../../CHANGELOG.md")).text()
