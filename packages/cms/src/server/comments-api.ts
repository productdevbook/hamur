import { after, createError, getRequestFingerprint, getRequestIP, type HamurEvent } from "hamur/server"
import { derivedCode, escapeXml } from "hamur/server/internal"
import type { CmsCommentList } from "../comments.ts"
import { formFields, formNode } from "../form.ts"
import { allows } from "./admin/access.ts"
import { knownUsers } from "./admin/invites.ts"
import { storedSettings } from "./admin/settings.ts"
import { urlOf } from "./admin/shell.ts"
import { commentsOf, type CommentSettings } from "./comment-settings.ts"
import { commentBody, commentName, commentNodes, commentSource } from "./comment-text.ts"
import {
  COMMENTS_METRIC,
  dropComment,
  isTrusted,
  revalidateComments,
  storeComment,
  type CommentedEntry,
} from "./comments.ts"
import { readFormInput, textsOf, type FormIssue } from "./form-input.ts"
import { line, mailOwner, tellMark, type FormMail } from "./form-mail.ts"
import { page, refusalPage, thanksPage } from "./form-page.ts"
import type { VisitorApiOptions } from "./forms-api.ts"
import { refuseSuspended, writeDeps } from "./site-writes.ts"
import { answerIssues, answerStored, visitorLimits, visitorPosts, withQuery, type VisitorPost } from "./visitor-post.ts"

const NAME_MAX = 80
const TEXT_MAX = 5000

/** What a comment sends: who wrote it when no account says so, and the text. */
const FIELDS = {
  type: "object",
  properties: {
    name: { type: "string", title: "Name", maxLength: NAME_MAX, description: "Not needed when you are signed in" },
    text: { type: "string", "x-hamur-cms": "textarea", title: "Comment", maxLength: TEXT_MAX },
  },
  required: ["text"],
}

/** An entry a request may read, and whether its own field `comments` is `false`, which closes it. */
export interface ReadableEntry {
  closed: boolean
}

export interface CommentsApiOptions extends VisitorApiOptions {
  /** The published entry as a visitor reads it, `undefined` for one that is not there or not for who asks. */
  entry(event: HamurEvent, entry: CommentedEntry): Promise<ReadableEntry | undefined>
}

const actionOf = (baseURL: string, { collection, id }: CommentedEntry) =>
  withQuery(urlOf(baseURL, `/api/_cms/comments/${encodeURIComponent(collection)}`), "entry", id)

/** The `form` of `useComments` for an entry that takes comments. */
export const commentForm = (
  { baseURL, login }: { baseURL: string; login: string },
  entry: CommentedEntry,
  { guests }: CommentSettings,
): NonNullable<CmsCommentList["form"]> => ({
  action: actionOf(baseURL, entry),
  fields: formFields(FIELDS),
  ...(guests ? {} : { signIn: urlOf(baseURL, login) }),
})

/** The mail of a comment that waits: its text as it was written, and no link to open. */
function commentMail(site: string, { collection, id }: CommentedEntry, name: string, text: string): FormMail {
  return {
    subject: line(`Comment to approve on ${site}`),
    html: `<p><strong>${escapeXml(name)}</strong> on ${escapeXml(`${collection}/${id}`)}</p><p><span style="white-space: pre-wrap">${escapeXml(text)}</span></p><hr><p>It is shown once someone approves it in the admin.</p>`,
  }
}

const LIMITS = visitorLimits("cms-comment")

/**
 * `POST /api/_cms/comments/<collection>?entry=<id>`: stores a comment on an entry its sender may read, `&parent=<id>` for a reply. Who sends
 * it is the user of the session, never what the body says, and a guest gives a name alone. A guest's comment always waits, since anyone can
 * write the name of someone whose comments were approved.
 */
export function createCommentsApi({ deps, baseURL, later = after, entries, entry: readEntry }: CommentsApiOptions) {
  const entryOf = (event: HamurEvent): CommentedEntry => ({
    collection: String(event.params.collection ?? ""),
    id: event.url.searchParams.get("entry") ?? "",
  })

  const opened = async (event: HamurEvent, entry: CommentedEntry): Promise<CommentSettings> => {
    const settings = commentsOf((await storedSettings(deps.db(), deps.tenant(event))).settings)
    const found = settings.collections.includes(entry.collection) && entry.id !== "" && (await readEntry(event, entry))
    if (!found) throw createError({ status: 404, message: "There is nothing here to comment on" })
    if (found.closed) throw createError({ status: 403, message: "This page takes no comments any more" })
    return settings
  }

  /** The name the comment shows, or why it has none, and whether it is shown at once. */
  const author = async (event: HamurEvent, user: string | undefined, written: unknown) => {
    const account = user === undefined ? undefined : (await knownUsers(deps, [user])).get(user)?.name
    const known = account === undefined ? undefined : commentName([...account].slice(0, NAME_MAX).join(""))
    const name = known ?? commentName(typeof written === "string" ? written : "")
    const tenant = deps.tenant(event)
    const trusted =
      user !== undefined &&
      ((known !== undefined && (await isTrusted({ db: deps.db(), tenant }, user))) ||
        (await allows(event, tenant, "Cms::collections")))
    return { name, trusted }
  }

  const post = async (event: HamurEvent, { body: sent, isPage, back }: VisitorPost): Promise<Response> => {
    const entry = entryOf(event)
    const { guests } = await opened(event, entry)
    const user = await deps.user(event)
    if (user === undefined && !guests) throw createError({ status: 401, message: "Sign in to leave a comment" })
    const parent = event.url.searchParams.get("parent") ?? undefined
    const own = actionOf(baseURL, entry)
    const named = parent === undefined ? own : withQuery(own, "parent", parent)
    const action = back === undefined ? named : withQuery(named, "back", back)
    const input = await readFormInput(FIELDS, sent)
    const { values } = input
    const { name, trusted } = await author(event, user, input.data.name)
    const body = commentBody(String(input.data.text ?? ""))
    const issues: FormIssue[] = [...input.issues]
    const isFine = (field: string) => !issues.some(({ path }) => path[0] === field)
    if (name === undefined && isFine("name"))
      issues.push({ message: "Write a name with a letter or a digit", path: ["name"] })
    if (body === undefined && isFine("text")) issues.push({ message: "Write a comment", path: ["text"] })
    if (issues.length || name === undefined || body === undefined) {
      if (!isPage) return answerIssues("The comment was not taken", issues)
      const note = "Your comment was not sent yet. Check the marked fields."
      const form = formNode(
        { form: "comment", action, fields: formFields(FIELDS) },
        { values, issues: textsOf(issues) },
      )!
      return page(422, "Comment", [["p", { role: "alert" }, note], form], back)
    }
    await refuseSuspended(event, deps)
    const tenant = deps.tenant(event)
    const site = { db: writeDeps(event, deps).db(), tenant }
    const status = trusted ? "approved" : "pending"
    const { result, id, room, told } = await storeComment(site, {
      entry,
      parent,
      name,
      user,
      body,
      status,
      address: getRequestIP(event) === undefined ? undefined : await getRequestFingerprint(event),
      secret: await derivedCode("hamur-cms-comment"),
    })
    const isNew = result === "stored"
    // Deleted or closed between the check and the write, which no row of a file entry could be locked against.
    if (isNew)
      try {
        await opened(event, entry)
      } catch (error) {
        await dropComment(site, id)
        throw error
      }
    later(event, async () => {
      if (isNew && !trusted)
        try {
          const text = commentSource(commentNodes(body))
          await mailOwner(event, deps, commentMail(deps.site(event).name, entry, name, text))
        } catch (error) {
          event.log.child({ name: "cms" }).error(error, `cms: a comment on ${tenant} is stored but was not mailed`)
        }
      const holder = { what: `${tenant} holds`, label: "Comments", noun: "comment", metric: COMMENTS_METRIC } as const
      await tellMark(event, deps, holder, room, told)
    })
    if (result === "full") throw createError({ status: 503, message: "No comments are taken here at the moment" })
    if (isNew && trusted) await revalidateComments(tenant, [entry])
    const shown = withQuery(own, "sent", trusted ? "shown" : "1")
    return answerStored(isPage, back === undefined ? shown : withQuery(shown, "back", back), { status })
  }

  return visitorPosts({
    noun: "comment",
    limits: LIMITS,
    post,
    sent: async (event, back) =>
      thanksPage(
        back,
        event.url.searchParams.get("sent") === "shown"
          ? "Your comment is on the page."
          : "Your comment is shown once it is approved.",
      ),
    refused: (_, status, message, back) => {
      if (status !== 401) return undefined
      const login = urlOf(baseURL, deps.login)
      const href = back === undefined ? login : withQuery(login, "redirect", back)
      return refusalPage(status, message, back, "comment", [["p", {}, ["a", { href }, "Sign in"]]])
    },
    entries,
  })
}
