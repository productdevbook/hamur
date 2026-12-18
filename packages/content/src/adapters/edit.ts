import type { MdElement, MdNode, MdRoot } from "hamur/markdown"

/** The attribute the edit markup is written as. */
export const EDIT_ATTRIBUTE = "data-hamur-edit"

/** What names an entry in the edit markup: the collection and the id. */
export interface EditTarget {
  collection: string
  id: string
}

/** `<collection>/<id>#<field path>`. */
export const editMark = ({ collection, id }: EditTarget, field: string): string => `${collection}/${id}#${field}`

/** `{ "data-hamur-edit": "posts/a#title" }`, to spread on the element an entry's field renders. */
export const editAttributes = (entry: EditTarget, field: string): Record<string, string> => ({
  [EDIT_ATTRIBUTE]: editMark(entry, field),
})

export const isEditTarget = (value: unknown): value is EditTarget =>
  typeof value === "object" &&
  value !== null &&
  typeof (value as EditTarget).collection === "string" &&
  typeof (value as EditTarget).id === "string"

/** The root with each element child marked `body.children[<index>]`; text and `html` nodes, which have no element to carry it, are left as they are. */
export function markBlocks(root: MdRoot, entry: EditTarget): MdRoot {
  const children = root.slice(2) as MdNode[]
  return [
    "root",
    root[1],
    ...children.map((child, index) =>
      typeof child === "string" || child[0] === "html"
        ? child
        : ([
            child[0],
            { ...child[1], ...editAttributes(entry, `body.children[${index}]`) },
            ...child.slice(2),
          ] as MdElement),
    ),
  ]
}
