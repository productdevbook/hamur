import { defineServer } from "hamur/server"
import { stamp } from "./stamp.ts"

export { getData, getPost, same, onlyLayer } from "./door/queries.ts"
export { apiLayer } from "./api/layer.ts"

export default defineServer({ plugins: [stamp] })
