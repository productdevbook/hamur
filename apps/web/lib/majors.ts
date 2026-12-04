/** What the page of an older major needs to say which major is newer and where the same page is there. */
export interface OlderMajor {
  major: number
  latest: number
  latestPages: string[]
}

/** The banner of an older major's page: the same page in the latest major, or that major's root when the page is gone. */
export function versionBanner(older: OlderMajor, path: string, escape: (text: string) => string): string {
  const target = older.latestPages.includes(path) ? path : "/"
  return `<p class="ds-version" role="note">You are reading the docs for Hamur ${older.major}.x; <a href="${escape(target)}">the latest is ${older.latest}.x</a></p>`
}
