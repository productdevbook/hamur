interface MdastNode {
  type: string
  value?: string
  children?: MdastNode[]
}

const startsWithTodo = (node: MdastNode): boolean =>
  node.type === "paragraph" && node.children?.[0]?.value?.startsWith("TODO") === true

export default function remarkTodos() {
  return (tree: MdastNode): MdastNode => ({ ...tree, children: tree.children?.filter((node) => !startsWithTodo(node)) })
}
