import { defineServer } from "hamur/server"
import { pluginStamp } from "./plugins/stamp.ts"
import { middleware01User } from "./middleware/01-user.ts"
import { middleware02Block } from "./middleware/02-block.ts"

export { postApiCount } from "./api/count.post.ts"
export { apiCount } from "./api/count.ts"
export { apiCrash } from "./api/crash.ts"
export { postApiEcho } from "./api/echo.post.ts"
export { apiFilesPath } from "./api/files/[...path].ts"
export { apiHello } from "./api/hello.ts"
export { api } from "./api/index.ts"
export { getApiPair } from "./api/pair.get.ts"
export { postApiPair } from "./api/pair.post.ts"
export { apiPlain } from "./api/plain.ts"
export { apiTeapot } from "./api/teapot.ts"
export { deleteApiUsersId } from "./api/users/[id].delete.ts"
export { getApiUsersId } from "./api/users/[id].get.ts"
export { count2 } from "./routes/count2.ts"
export { count3 } from "./routes/count3.ts"
export { feed } from "./routes/feed.ts"
export { getFeedXml } from "./routes/feed.xml.get.ts"
export { robotsTxt } from "./routes/robots.txt.ts"
export { usersId } from "./routes/users/[id].ts"

export default defineServer({
  plugins: [pluginStamp],
  middleware: [middleware01User, middleware02Block],
})
