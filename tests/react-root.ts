import { mkdir, writeFile } from "node:fs/promises"
import { join } from "node:path"

const PROBE = `import { useEffect, useId } from "react";

export default function RootProbe() {
  const id = useId();
  useEffect(() => {
    const counter = window as unknown as { __mounts?: number };
    counter.__mounts = (counter.__mounts ?? 0) + 1;
  }, []);
  return (
    <main>
      <h1>Root probe</h1>
      <p id="probe">{id}</p>
    </main>
  );
}
`

/** A `prepare` for a copy of `conformance-react`: adds `/root-probe`, whose `useId()` is shown and whose effect counts its runs in `window.__mounts`; `react` is written into the config when given. */
export function rootProbe(react?: string): (root: string) => Promise<void> {
  return async (root) => {
    await mkdir(join(root, "app/pages"), { recursive: true })
    await writeFile(join(root, "app/pages/root-probe.tsx"), PROBE)
    if (react === undefined) return
    const file = join(root, "hamur.config.ts")
    await writeFile(
      file,
      (await Bun.file(file).text()).replace('framework: "react",', `framework: "react", react: ${react},`),
    )
  }
}
