import { defineServer } from "hamur/server"
import { pluginK52 } from "./plugins/k52.ts"
import { k78RedirectUser, k78RequireUser } from "./data/guards.ts"
import { c612Nonce } from "./data/nonce.ts"

export { k71Add, k71AddFresh, k71List } from "./data/notes.ts"
export { k72Item, k73GoAway } from "./data/items.ts"
export { k74Greet, k74Unreached, k75Hello, k76Save } from "./data/door.ts"
export {
  k77Aborted,
  k77Away,
  k77Chained,
  k77Missing,
  k77Read,
  k78Go,
  k78Row,
  k78Session,
  k78SignIn,
  k78SignOut,
  k78Whoami,
} from "./data/gate.ts"
export { k79Big, k79File, k79Go, k79Valid } from "./data/forms.ts"
export { k81Read, k81Toggle } from "./data/authz.ts"

export default defineServer({
  plugins: [pluginK52],
  middleware: [
    { route: "/k78-list/**", handler: k78RequireUser },
    { route: "/k78-listgo/**", handler: k78RedirectUser },
    { route: "/prehydrate", handler: c612Nonce },
    { route: "/deferred", handler: c612Nonce },
  ],
})
export { getApiAsync } from "./api/async.get.ts"
export { getApiAwait } from "./api/await.get.ts"
export { getApiCount } from "./api/count.get.ts"
export { postApiEcho } from "./api/echo.post.ts"
export { getApiEchoSlug } from "./api/echo/[slug].get.ts"
export { getApiHello } from "./api/hello.get.ts"
export { getApiKGate } from "./api/k-gate.get.ts"
export { getApiK37 } from "./api/k37.get.ts"
export { apiK45 } from "./api/k45.ts"
export { getApiC611Errors } from "./api/c611-errors.get.ts"
export { getApiK52Logs } from "./api/k52-logs.get.ts"
export { getApiK52 } from "./api/k52.get.ts"
export { getApiK53Spans } from "./api/k53-spans.get.ts"
export { getApiK72Calls } from "./api/k72-calls.get.ts"
export { getApiN } from "./api/n.get.ts"
export { getApiSlow } from "./api/slow.get.ts"
export { getApiSlowdata } from "./api/slowdata.get.ts"
export { getApiWhoami } from "./api/whoami.get.ts"
export { getApiXk } from "./api/xk.get.ts"
export { addRow, addTodo, addTodoState, getTime } from "./functions/todo.ts"
export { loadBlogSlug } from "./pages/blog/[slug].ts"
export { loadBoom } from "./pages/boom.ts"
export { likeFetcher, loadFetcher } from "./pages/fetcher.ts"
export { loadForm, saveForm } from "./pages/form.ts"
export { loadK52 } from "./pages/k52.ts"
export { loadK59, loadK59Child, loadK59Layout } from "./pages/k59.ts"
export { loadK61Broken, loadK61RenderBroken, loadK61Slow, postApiK61Break, postApiK61Fix } from "./pages/k61.ts"
export { loadK62App } from "./pages/k62.ts"
export { loadK66Brief } from "./pages/k66.ts"
export { pickKeyless } from "./pages/keyless.ts"
export { loadMatches } from "./pages/matches.ts"
export { loadMatchesChild } from "./pages/matches/child.ts"
export { loadNestedChild } from "./pages/nested/child.ts"
export { loadOptimisticRun } from "./pages/optimistic-run.ts"
export { loadRouteStatusLoader } from "./pages/route-status-loader.ts"
export { actionSignup } from "./pages/signup.ts"
export { actionStatus, loadStatus } from "./pages/status.ts"
export { saveSubmit } from "./pages/submit.ts"
export { actionTodoforms } from "./pages/todoforms.ts"
export { createTodo, loadTodos, removeTodo } from "./pages/todos.ts"
export { loadUseaction } from "./pages/useaction.ts"
export { getApiBig } from "./api/big.get.ts"
export { loadDashFatal } from "./pages/dash/fatal.ts"
export { loadDeferredFail, loadDeferredFailSlow } from "./pages/deferred-fail.ts"
export { loadDeferred, loadDeferredSlow } from "./pages/deferred.ts"
export { loadK78Chain } from "./pages/k78-chain.ts"
export { loadShopId } from "./pages/shop/[id].ts"
export { loadStreamOffChild } from "./pages/stream-off.ts"
export { loadDashRedirects } from "./pages/dash/redirects.ts"
export { loadK80 } from "./pages/k80.ts"
export { loadStreamChild } from "./pages/stream.ts"
