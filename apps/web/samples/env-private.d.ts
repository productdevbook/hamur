// What typegen writes for an app whose app/env.ts declares these names; the samples share no app.
declare module "#hamur/env/private" {
  export const FEED_TOKEN: string
  export const OPS_PASSWORD: string
  export const UPLOAD_SECRET: string
  export const SSO_CLIENT_ID: string
  export const SSO_CLIENT_SECRET: string
}
