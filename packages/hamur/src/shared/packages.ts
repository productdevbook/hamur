/** The UI kit's packages, which have their own versions. */
const UI_KIT = new Set(["react", "vue", "svelte", "solid", "angular", "web", "ui-core", "ui-dom"])

/** `hamur` and the `@hamur/*` packages released with it. */
export function isFrameworkPackage(name: string): boolean {
  if (name === "hamur") return true
  return name.startsWith("@hamur/") && !UI_KIT.has(name.slice("@hamur/".length))
}
