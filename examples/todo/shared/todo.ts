export interface Todo {
  id: string
  title: string
  done: boolean
  createdAt: number
}

export interface TodosData {
  todos: Todo[]
  csrf: string
}
