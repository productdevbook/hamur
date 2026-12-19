import type { AdminMediaFile } from "../src/server/admin/media.ts"
import type { AdminMedia } from "../src/server/media.ts"
import { segment, type AdminApi, type Answer, type Fetcher } from "./api.ts"

export interface MediaSearch {
  /** Part of a name. */
  text?: string
  /** One folder, `""` the top; every folder when left out. */
  folder?: string
  kind?: "image" | "video" | "audio"
  trash?: boolean
  /** The `nextCursor` of the page before. */
  cursor?: string
}

/** The media library of the site, as the admin's pages and pickers use it. */
export interface MediaClient {
  list(search?: MediaSearch): Promise<Answer<{ items: AdminMedia[]; nextCursor: string | null }>>
  folders(): Promise<string[]>
  /** One file, and the entries that use it. */
  get(id: string): Promise<Answer<AdminMediaFile>>
  /** A new file of the library from a file of the browser. */
  upload(file: File, folder?: string): Promise<Answer<AdminMedia>>
  /** Puts a file of the browser in the place of `old`, whose id and places stay. */
  replace(old: Pick<AdminMedia, "id" | "version">, file: File): Promise<Answer<AdminMedia>>
  edit(id: string, changes: Partial<Pick<AdminMedia, "name" | "folder" | "alt" | "focal">>): Promise<Answer<AdminMedia>>
  trash(id: string, confirm: boolean): Promise<Answer<AdminMedia>>
  restore(id: string): Promise<Answer<AdminMedia>>
  remove(id: string, confirm: boolean): Promise<Answer<{ id: string }>>
}

/** The library through the admin's API; `fetcher` sends the bytes of an upload to the URL the API signs. */
export function createMediaClient(api: AdminApi, fetcher: Fetcher): MediaClient {
  const at = (id: string, action?: string) => `media/${segment(id)}${action === undefined ? "" : `/${action}`}`

  /** Gives back what an upload that did not end well still holds; one that is gone already answers 404, which changes nothing. */
  const cancel = (id: string) => api.send("POST", at(id, "cancel"), {})

  async function settled<T>(id: string, sent: Promise<Answer<T>>): Promise<Answer<T>> {
    const answer = await sent
    if (!answer.ok) await cancel(id)
    return answer
  }

  async function stage(file: File, place: { folder: string } | { replaces: string }): Promise<Answer<{ id: string }>> {
    const type = file.type || "application/octet-stream"
    const made = await api.send<{ id: string; uploadURL: string }>("POST", "media", {
      name: file.name,
      type,
      bytes: file.size,
      ...place,
    })
    if (!made.ok) return made
    const sent = await fetcher(made.data.uploadURL, {
      method: "PUT",
      headers: { "content-type": type },
      body: file,
    }).catch(() => undefined)
    if (sent?.ok) return made
    await cancel(made.data.id)
    const why = sent === undefined ? "the storage did not answer" : `the storage answered ${sent.status}`
    return { ok: false, status: sent?.status ?? 0, message: `${file.name} was not uploaded: ${why}` }
  }

  return {
    list(search = {}) {
      const query = new URLSearchParams()
      for (const [key, value] of Object.entries(search))
        if (value !== undefined && value !== false && (value !== "" || key === "folder")) query.set(key, String(value))
      return api.get("media", query)
    },
    async folders() {
      const answer = await api.get<{ folders: string[] }>("media/folders")
      return answer.ok ? answer.data.folders : []
    },
    get: (id) => api.get(at(id)),
    async upload(file, folder = "") {
      const staged = await stage(file, { folder })
      if (!staged.ok) return staged
      return settled(staged.data.id, api.send("POST", at(staged.data.id, "complete"), {}))
    },
    async replace({ id, version }, file) {
      const staged = await stage(file, { replaces: id })
      if (!staged.ok) return staged
      return settled(staged.data.id, api.send("POST", at(id, "replace"), { upload: staged.data.id, version }))
    },
    edit: (id, changes) => api.send("PATCH", at(id), changes),
    trash: (id, confirm) => api.send("DELETE", at(id), { confirm }),
    restore: (id) => api.send("POST", at(id, "restore"), {}),
    remove: (id, confirm) => api.send("POST", at(id, "delete"), { confirm }),
  }
}
