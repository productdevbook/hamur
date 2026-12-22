import { defineServer } from "hamur/server"
import { removeGuard } from "./guards/remove.ts"
import { requireLogin } from "./guards/login.ts"
import { timing } from "./guards/timing.ts"
import { timer } from "./timer.ts"

export { listUsers } from "./admin.ts"
export { getArticle, listArticles } from "./articles.ts"
export { listBooks } from "./books.ts"
export { getForecast } from "./forecast.ts"
export { addNote } from "./notes.ts"
export { sendContact } from "./contact.ts"
export { getAccount, getDashboard, listOrders } from "./dashboard.ts"
export { getWeather, serverTime } from "./cached.ts"
export { checksum, report } from "./files.ts"
export { listArchive } from "./archive.ts"
export { listPostParams } from "./post-params.ts"
export { getComments, getPost, listPosts, renamePost } from "./posts.ts"
export { hello } from "./hello.ts"
export { getProfile } from "./profile.ts"
export { logIn, logOut, whoami } from "./session.ts"
export { countdown } from "./stream.ts"
export { addTodo, listTodos, removeTodo } from "./todos.ts"
export { upload } from "./upload.ts"

export default defineServer({
  plugins: [timer],
  middleware: [removeGuard, { route: "/admin/**", handler: requireLogin }],
  handlerMiddleware: [timing],
})
