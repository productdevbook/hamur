import { BLOCKS, digits, readRows } from "./check-diagnostics.ts"

const CORE_BLOCKS = BLOCKS.filter((block) => block.package === "hamur").map((block) => block.file)

/** The next free code of a package's block; `block` names the area of `hamur`. Throws a `next-code: …` message. */
export function nextCode(root: string, name: string, letter = "E", area?: string): string {
  const packages = [...new Set(BLOCKS.map((block) => block.package))]
  if (!packages.includes(name))
    throw new Error(`next-code: unknown package "${name}"; use one of: ${packages.join(", ")}`)
  if (letter !== "E" && letter !== "W") throw new Error(`next-code: the letter is E or W, not "${letter}"`)
  if (name === "hamur" && !area)
    throw new Error(`next-code: hamur needs a block: ${CORE_BLOCKS.slice(0, -1).join(", ")} or ${CORE_BLOCKS.at(-1)}`)
  const block = BLOCKS.find((entry) => entry.package === name && (name !== "hamur" || entry.file === area))
  if (!block) throw new Error(`next-code: unknown block "${area}" of hamur; use one of: ${CORE_BLOCKS.join(", ")}`)
  const used = readRows(root)
    .rows.map((row) => Number(row.code.slice("HAMUR_E".length)))
    .filter((number) => number >= block.from && number <= block.to)
  const next = used.length ? Math.max(...used) + 1 : block.from
  if (next > block.to)
    throw new Error(`next-code: the block ${digits(block.from)} – ${digits(block.to)} of ${name} is full`)
  return `HAMUR_${letter}${digits(next)}`
}

if (import.meta.main) {
  const [name, ...rest] = process.argv.slice(2)
  const area = name === "hamur" ? rest.shift() : undefined
  try {
    console.log(nextCode(process.cwd(), name ?? "", rest[0], area))
  } catch (error) {
    console.error((error as Error).message)
    process.exit(1)
  }
}
