import { defineServer } from "hamur/server"
import { pluginSecrets } from "./secrets.ts"

export { addTodo, listTodos, loadTodos, removeTodo, toggleTodo } from "./todos.ts"

export default defineServer({
  plugins: [pluginSecrets],
})
