/** The UI libraries, a line of versions of their own: `hamur upgrade` never moves them. */
const UI_LIBRARY = /^@hamur\/(?:ui(?:-.+)?|emoji-data|phone-data)$/

/** `hamur` and the `@hamur/*` packages released with it. */
export function isFrameworkPackage(name: string): boolean {
  if (name === "hamur") return true
  return name.startsWith("@hamur/") && !UI_LIBRARY.test(name)
}

/** The versions that keep the API of `version`: up to the next minor below 1.0 (`>=0.0.9 <0.1.0`), `^` from 1.0. */
export function compatibleRange(version: string): string {
  const [major = "0", minor = "0"] = version.split(/[.+-]/)
  return major === "0" ? `>=${version} <0.${Number(minor) + 1}.0` : `^${version}`
}
