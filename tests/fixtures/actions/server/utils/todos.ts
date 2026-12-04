const items: string[] = []

export const todos = {
  all: () => [...items],
  add: (title: string) => void items.push(title),
  remove: (title: string) => {
    const index = items.indexOf(title)
    if (index >= 0) items.splice(index, 1)
  },
}
