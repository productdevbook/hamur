const MAX = 63

/**
 * `name` as a Worker, a database and an R2 bucket take it: 3 to 63 lowercase letters, digits and inner `-`. It is for a name that is written
 * into a new app; the presets name a deployment by a rule of their own, which cannot change.
 */
export function resourceName(name: string): string {
  const short = name
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+/, "")
    .slice(0, MAX)
    .replace(/-+$/, "")
  return short.length < 3 ? [short, "hamur-app"].filter(Boolean).join("-") : short
}
