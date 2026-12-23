import { defineServer } from "hamur/server"
import { removeGuard } from "./guards/remove.ts"
import { requireLogin } from "./guards/login.ts"
import { timing } from "./guards/timing.ts"
import { timer } from "./timer.ts"

export { listUsers } from "./admin.ts"
export { getArticle, listArticles } from "./articles.ts"
export { getBook, listReviews } from "./book.ts"
export { listBooks } from "./books.ts"
export { getComponentPage, listComponentPages } from "./components.ts"
export { getForecast } from "./forecast.ts"
export { addNote } from "./notes.ts"
export { sendContact } from "./contact.ts"
export { getAccount, listOrders } from "./dashboard.ts"
export { getWeather, serverTime } from "./cached.ts"
export { checksum, report } from "./files.ts"
export { listArchive } from "./archive.ts"
export { listPostParams } from "./post-params.ts"
export { searchBooks } from "./search.ts"
export { getProduct, getReviews, getStock, listProductParams } from "./products.ts"
export { getVisits, listTotals } from "./stats.ts"
export { getComments, getPost, listPosts, renamePost } from "./posts.ts"
export { hello } from "./hello.ts"
export { getProfile } from "./profile.ts"
export { logIn, logOut, whoami } from "./session.ts"
export { countdown } from "./stream.ts"
export { addTodo, listTodos, removeTodo } from "./todos.ts"
export { upload } from "./upload.ts"
export { getContact, getViewer, renameContact } from "../../migrate-react-router/server/index.ts"

export default defineServer({
  plugins: [timer],
  middleware: [removeGuard, { route: "/admin/**", handler: requireLogin }],
  handlerMiddleware: [timing],
})
