import type { MdNode, MdProps } from "hamur/markdown"

/** A mark around inline text: emphasis, a link, code. */
export interface Mark {
  tag: string
  props: MdProps
}

/** Text, or one node that is edited as a whole (an image, a line break, a component), inside its marks, the outermost first. */
interface Run {
  node: MdNode
  marks: Mark[]
}

/** The inline elements that mark the text in them; any other inline node is one character wide and edited as a whole. */
export const MARKS: ReadonlySet<string> = new Set(["a", "strong", "em", "del", "u", "span", "code"])

const same = (a: Mark | undefined, b: Mark | undefined) =>
  a !== undefined && b !== undefined && a.tag === b.tag && JSON.stringify(a.props) === JSON.stringify(b.props)

const widthOf = ({ node }: Run) => (typeof node === "string" ? node.length : 1)

function runsOf(nodes: readonly MdNode[], marks: Mark[] = []): Run[] {
  return nodes.flatMap((node): Run[] => {
    if (typeof node === "string") return node === "" ? [] : [{ node, marks }]
    const [tag, props, ...children] = node
    return MARKS.has(tag) ? runsOf(children, [...marks, { tag, props }]) : [{ node, marks }]
  })
}

/** The nodes of `runs`: neighbours with one outermost mark share its element, and neighbouring texts are one string. */
function nodesOf(runs: readonly Run[]): MdNode[] {
  const nodes: MdNode[] = []
  for (let index = 0; index < runs.length;) {
    const { node, marks } = runs[index]!
    const [mark] = marks
    if (mark === undefined) {
      const last = nodes.at(-1)
      if (typeof node === "string" && typeof last === "string") nodes[nodes.length - 1] = last + node
      else nodes.push(node)
      index++
      continue
    }
    let end = index + 1
    while (end < runs.length && same(runs[end]!.marks[0], mark)) end++
    const inside = runs.slice(index, end).map((run) => ({ node: run.node, marks: run.marks.slice(1) }))
    nodes.push([mark.tag, mark.props, ...nodesOf(inside)])
    index = end
  }
  return nodes
}

/** The runs from `start` to `end`, a text cut where one of them falls in it. */
function cut(runs: readonly Run[], start: number, end: number): Run[] {
  const out: Run[] = []
  let at = 0
  for (const run of runs) {
    const from = Math.max(start - at, 0)
    const to = Math.min(end - at, widthOf(run))
    if (from < to) out.push(typeof run.node === "string" ? { ...run, node: run.node.slice(from, to) } : run)
    at += widthOf(run)
  }
  return out
}

/** The width of inline nodes: the characters of their text, and 1 for each node edited as a whole. */
export const widthOfNodes = (nodes: readonly MdNode[]): number =>
  runsOf(nodes).reduce((width, run) => width + widthOf(run), 0)

export const normalized = (nodes: readonly MdNode[]): MdNode[] => nodesOf(runsOf(nodes))

/** `nodes`, what a text drawn from `before` holds after an edit, with the soft breaks of `before`, shown as spaces, where it was not edited. */
export function withBreaks(nodes: readonly MdNode[], before: readonly MdNode[]): MdNode[] {
  const textOf = (runs: readonly Run[]) => runs.map(({ node }) => (typeof node === "string" ? node : "\uFFFC")).join("")
  const old = textOf(runsOf(before))
  if (!old.includes("\n")) return [...nodes]
  const shown = old.replaceAll("\n", " ")
  const runs = runsOf(nodes)
  const now = textOf(runs)
  const least = Math.min(shown.length, now.length)
  let start = 0
  while (start < least && shown[start] === now[start]) start++
  let end = 0
  while (end < least - start && shown[shown.length - 1 - end] === now[now.length - 1 - end]) end++
  const breaks = new Set<number>()
  for (let at = old.indexOf("\n"); at !== -1; at = old.indexOf("\n", at + 1)) {
    if (at < start) breaks.add(at)
    else if (at >= old.length - end) breaks.add(at + now.length - old.length)
  }
  let from = 0
  return nodesOf(
    runs.map((run) => {
      const at = from
      from += widthOf(run)
      if (typeof run.node !== "string") return run
      const text = run.node.split("").map((character, index) => (breaks.has(at + index) ? "\n" : character))
      return { ...run, node: text.join("") }
    }),
  )
}

export const slice = (nodes: readonly MdNode[], start: number, end = Infinity): MdNode[] =>
  nodesOf(cut(runsOf(nodes), start, end))

/** `nodes` with what is from `start` to `end` replaced by `insert`. */
export function replaceRange(
  nodes: readonly MdNode[],
  start: number,
  end: number,
  insert: readonly MdNode[],
): MdNode[] {
  const runs = runsOf(nodes)
  return nodesOf([...cut(runs, 0, start), ...runsOf(insert), ...cut(runs, end, Infinity)])
}

/** The marks every text from `start` to `end` has; at a caret those of the character before it. */
export function marksAt(nodes: readonly MdNode[], start: number, end: number): Mark[] {
  const runs = cut(runsOf(nodes), start === end ? start - 1 : start, start === end ? Math.max(start, 1) : end)
  const [first, ...rest] = runs.filter(({ node }) => typeof node === "string")
  return (first?.marks ?? []).filter((mark) => rest.every(({ marks }) => marks.some((one) => one.tag === mark.tag)))
}

/** `marks` with `mark` in it: a link outside every other, `code` inside, since it holds only text. */
function withMark(marks: readonly Mark[], mark: Mark): Mark[] {
  const others = marks.filter(({ tag }) => tag !== mark.tag)
  if (mark.tag === "a") return [mark, ...others]
  const code = others.findIndex(({ tag }) => tag === "code")
  return code === -1 ? [...others, mark] : others.toSpliced(code, 0, mark)
}

/** Text typed at a caret whose marks the toolbar changed. */
export const marked = (text: string, marks: readonly Mark[]): MdNode[] => nodesOf([{ node: text, marks: [...marks] }])

/** The marks at a caret once `tag` is switched there. */
export const switched = (marks: readonly Mark[], tag: string): Mark[] =>
  marks.some((mark) => mark.tag === tag)
    ? marks.filter((mark) => mark.tag !== tag)
    : withMark(marks, { tag, props: {} })

/** Sets `mark` from `start` to `end`, or takes the marks of its tag away there. */
export function setMark(nodes: readonly MdNode[], start: number, end: number, mark: Mark, on: boolean): MdNode[] {
  const runs = runsOf(nodes)
  const inside = cut(runs, start, end).map((run): Run => {
    if (!on) return { ...run, marks: run.marks.filter(({ tag }) => tag !== mark.tag) }
    return mark.tag === "code" && typeof run.node !== "string" ? run : { ...run, marks: withMark(run.marks, mark) }
  })
  return nodesOf([...cut(runs, 0, start), ...inside, ...cut(runs, end, Infinity)])
}

/** Switches a mark from `start` to `end`: off when all the text there has it. */
export const toggleMark = (nodes: readonly MdNode[], start: number, end: number, tag: string): MdNode[] =>
  setMark(nodes, start, end, { tag, props: {} }, !marksAt(nodes, start, end).some((mark) => mark.tag === tag))

/** The link the caret is in, with where it starts and ends. */
export function linkAt(
  nodes: readonly MdNode[],
  at: number,
): { start: number; end: number; props: MdProps } | undefined {
  let start = 0
  for (const node of nodesOf(
    runsOf(nodes).map((run) => ({ ...run, marks: run.marks.filter(({ tag }) => tag === "a") })),
  )) {
    const end = start + widthOfNodes([node])
    if (typeof node !== "string" && node[0] === "a" && at >= start && at <= end) return { start, end, props: node[1] }
    start = end
  }
  return undefined
}

/** `nodes` with the node `old`, found by identity at any depth of marks, replaced. */
export function replaceNode(nodes: readonly MdNode[], old: MdNode, next: readonly MdNode[]): MdNode[] {
  return nodesOf(
    runsOf(nodes).flatMap((run): Run[] =>
      run.node === old ? next.map((node) => ({ node, marks: run.marks })) : [run],
    ),
  )
}
