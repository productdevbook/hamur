/** The UI kit's packages, which have their own versions. */
const UI_KIT = new Set(["react", "vue", "svelte", "solid", "angular", "web", "ui-core", "ui-dom"])

/** `hamur` and the `@hamur/*` packages released with it. */
export function isFrameworkPackage(name: string): boolean {
  if (name === "hamur") return true
  return name.startsWith("@hamur/") && !UI_KIT.has(name.slice("@hamur/".length))
}

/** The versions that keep the API of `version`: up to the next minor below 1.0 (`>=0.0.9 <0.1.0`), `^` from 1.0. */
export function compatibleRange(version: string): string {
  const [major = "0", minor = "0"] = version.split(/[.+-]/)
  return major === "0" ? `>=${version} <0.${Number(minor) + 1}.0` : `^${version}`
}
