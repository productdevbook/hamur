import type { HamurEvent } from "hamur/server"
import { answerMessage } from "./admin/write.ts"
import type { MediaReader } from "./media-reader.ts"

const IDS_MAX = 100

/** `GET /api/_cms/media?id=<id>&id=<id>`: an object with each id asked for, `null` for one that is no file a visitor may read. It lists nothing. */
export const createMediaApi =
  (reader: MediaReader) =>
  async (event: HamurEvent): Promise<Response> => {
    const params = new URL(event.request.url).searchParams
    const other = [...params.keys()].find((key) => key !== "id")
    if (other !== undefined)
      return answerMessage(400, `the media library has no parameter ${JSON.stringify(other)}; it takes id`)
    const ids = params.getAll("id")
    if (ids.length < 1 || ids.length > IDS_MAX)
      return answerMessage(400, `id must be given 1 to ${IDS_MAX} times (got ${ids.length})`)
    const files = await reader.files(event, ids)
    return Response.json(Object.fromEntries(ids.map((id) => [id, files.get(id) ?? null])))
  }
