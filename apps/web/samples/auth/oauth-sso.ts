import { oauthAtproto, oauthAuth0, oauthGoogle, oauthOIDC, setUserSession } from "@hamur/auth/server"
import { SSO_CLIENT_ID, SSO_CLIENT_SECRET } from "#hamur/env/private"
import { defineHandler, useStorage } from "hamur/server"

export const google = defineHandler({
  route: "/auth/google",
  method: "GET",
  raw: true,
  handler: oauthGoogle({
    async onSuccess(event, { user }) {
      await setUserSession(event, { user: { id: String(user.sub), name: String(user.name), role: "member" } })
    },
  }),
})

export const auth0 = defineHandler({
  route: "/auth/auth0",
  method: "GET",
  raw: true,
  handler: oauthAuth0({
    async onSuccess(event, { user }) {
      await setUserSession(event, { user: { id: String(user.sub), name: String(user.name), role: "member" } })
    },
  }),
})

export const sso = defineHandler({
  route: "/auth/sso",
  method: "GET",
  raw: true,
  handler: oauthOIDC({
    issuer: "https://idp.example",
    clientId: SSO_CLIENT_ID,
    clientSecret: SSO_CLIENT_SECRET,
    async onSuccess(event, { user }) {
      await setUserSession(event, {
        user: { id: user.sub ?? "", name: String(user.name ?? user.email), role: "member" },
      })
    },
  }),
})

export const bluesky = defineHandler({
  route: "/auth/bluesky",
  method: "GET",
  raw: true,
  handler: oauthAtproto({
    clientMetadata: { client_name: "Example" },
    async onSuccess(event, { did, handle, tokens, dpopKey }) {
      await setUserSession(event, { user: { id: did, name: handle, role: "member" } })
      await useStorage("atproto").setItem(did, { accessToken: tokens.access_token, dpopKey })
    },
  }),
})
