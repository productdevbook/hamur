export interface Finding {
  line: number
  match: string
  message: string
}

const CHAPTER_SOURCE = String.raw`(?<![\d.])(?:0[1-9]|1\d|2[0-5])(?:\.\d+)?\s?§\s?(?:\d+(?:\.\d+)*|[A-Z][a-z]+)`
const CHAPTER = new RegExp(CHAPTER_SOURCE, "g")
const HAS_CHAPTER = new RegExp(CHAPTER_SOURCE)
const SECTION_SIGN = /§/g
const STANDARD =
  /\b(?:RFC|ISO|IEC|ECMA|WCAG|WHATWG|W3C|IETF|OWASP|NIST|ARIA|CSP\d*|FIPS|OIDC|OpenID|OAuth|GraphQL|WebAuthn|HTML|CSS|Fetch|URL|HTTP|UTS|Unicode|ES\d*)\b/
const ITEM = /(?<![\w-])C-\d{3,4}(?![\w-])/g
const DECISION = /(?<![\w#$-])(?:D(?:[1-9]\d|1\d\d)[a-d]?|D3[a-d])(?![\w-])/g
const ISSUE = /(?<![\w/#-])#\d{4}(?=[:,)])/g
/** A file that quotes another project (its test titles, its changelog) says once whose issues its bare numbers are. */
const ISSUES_OF = /Issue numbers in this file are [\w.-]+\/[\w.-]+'s\b/
const OLD_DOCS = /docs-site\//g
const OLD_PLAYGROUND = /(?<!apps\/)playground\//g
const OLD_TEST = /(?<![\w./-])test\/(?:fixtures|conformance|utils|browser)\//g
const OLD_REPOSITORY = /github\.com[/:]productdevbook\/(?!hamur(?:-vscode)?(?![\w-]))[\w.-]+/g
const HOME = /\/(?:home|Users)\//g
const PATH_DATA = /^\s*[Mm][MmLlHhVvCcSsQqTtAaZzD\d\s,.+eE-]+$/

const MESSAGES = {
  chapter: (m: string) => `"${m}" names a document readers cannot open; say what it says`,
  item: (m: string) => `"${m}" names an issue readers cannot open; say what it is about`,
  decision: (m: string) => `"${m}" names a decision readers cannot open; say the rule`,
  issue: (m: string) => `"${m}" names no repository; write owner/repo${m} or say what it is about`,
  oldPath: (m: string) => `"${m}" is an old path; it is "${newPath(m)}"`,
  oldName: (m: string) => `"${m}" is an old name; it is "github.com/productdevbook/hamur"`,
  home: (m: string) => `"${m}…" is a path of one machine; run typegen in place`,
}

function newPath(old: string): string {
  if (old.startsWith("docs-site/")) return "apps/web/"
  if (old.startsWith("playground/")) return "apps/playground/"
  return `tests/${old.slice("test/".length)}`
}

function inPathData(line: string, index: number): boolean {
  for (const quote of ['"', "'", "`"]) {
    const start = line.lastIndexOf(quote, index - 1)
    const end = line.indexOf(quote, index)
    if (start !== -1 && end !== -1 && PATH_DATA.test(line.slice(start + 1, end))) return true
  }
  return false
}

export function isChecked(path: string): boolean {
  if (/^(?:docs|\.claude|private|spikes)\//.test(path)) return false
  if (path === "CLAUDE.md" || path === "CHANGELOG.md") return false
  if (path === "scripts/check-names.ts" || path === "scripts/check-names.test.ts") return false
  if (/(?:^|\/)(?:vendor|third_party|node_modules)\//.test(path) || /\.min\./.test(path)) return false
  if (path.startsWith("tests/ui-upstream/")) return false
  return true
}

export function findNames(path: string, text: string): Finding[] {
  const found: Finding[] = []
  const generated = /(?:^|\/)generated\//.test(path)
  const issuesNamed = ISSUES_OF.test(text)
  const lines = text.split("\n")
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!
    const add = (re: RegExp, message: (m: string) => string, skipPathData: boolean) => {
      for (const m of line.matchAll(re)) {
        if (skipPathData && inPathData(line, m.index)) continue
        found.push({ line: i + 1, match: m[0], message: message(m[0]) })
      }
    }
    add(CHAPTER, MESSAGES.chapter, false)
    if (line.includes("§") && !STANDARD.test(line) && !HAS_CHAPTER.test(line))
      add(SECTION_SIGN, MESSAGES.chapter, false)
    add(ITEM, MESSAGES.item, true)
    add(DECISION, MESSAGES.decision, true)
    if (!issuesNamed) add(ISSUE, MESSAGES.issue, false)
    for (const re of [OLD_DOCS, OLD_PLAYGROUND, OLD_TEST]) add(re, MESSAGES.oldPath, false)
    add(OLD_REPOSITORY, MESSAGES.oldName, false)
    if (generated) add(HOME, MESSAGES.home, false)
  }
  return found
}

if (import.meta.main) {
  const listed = Bun.spawnSync(["git", "ls-files", "-z"], { cwd: process.cwd(), stdout: "pipe", stderr: "pipe" })
  if (listed.exitCode !== 0) {
    console.error(`check:names: git ls-files failed: ${listed.stderr.toString().trim()}`)
    process.exit(1)
  }
  const files = listed.stdout.toString().split("\0").filter(Boolean).filter(isChecked)
  let read = 0
  let failed = false
  for (const file of files) {
    const bytes = await Bun.file(file)
      .bytes()
      .catch(() => null)
    if (!bytes || bytes.includes(0)) continue
    read++
    for (const f of findNames(file, new TextDecoder().decode(bytes))) {
      console.error(`check:names: ${file}:${f.line}: ${f.message}`)
      failed = true
    }
  }
  if (failed) process.exit(1)
  console.log(`check:names: ${read} files, no name a reader cannot open`)
}
