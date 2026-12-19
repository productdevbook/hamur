const MAX = 63

/** `name` in the lowercase letters, digits and inner `-` a platform takes in a project's name; `""` when none is left. */
export function platformName(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+/, "")
    .slice(0, MAX)
    .replace(/-+$/, "")
}

/** `platformName` for a resource too, such as an R2 bucket, whose name has at least three characters. */
export function resourceName(name: string): string {
  const short = platformName(name)
  return short.length < 3 ? [short, "hamur-app"].filter(Boolean).join("-") : short
}
