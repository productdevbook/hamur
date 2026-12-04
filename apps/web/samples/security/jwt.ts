import { defineHandler, requireJWT, signJWT, useRuntimeConfig } from "hamur/server"

const secret = () => String(useRuntimeConfig().jwtSecret)

export const token = defineHandler({
  route: "/api/token",
  method: "POST",
  async handler() {
    return {
      token: await signJWT({ scope: "read" }, secret(), {
        alg: "HS256",
        expiresIn: 900,
        issuer: "https://api.example",
        audience: "web",
        subject: "ada",
      }),
    }
  },
})

export const data = defineHandler({
  route: "/api/data",
  method: "GET",
  async handler(_, { event }) {
    const claims = await requireJWT(event, {
      key: secret(),
      algorithms: ["HS256"],
      issuer: "https://api.example",
      audience: "web",
    })
    return { sub: claims.sub }
  },
})

export const partner = defineHandler({
  route: "/api/partner",
  method: "GET",
  async handler(_, { event }) {
    const claims = await requireJWT(event, {
      key: { jwksUri: "https://idp.example/.well-known/jwks.json" },
      algorithms: ["RS256"],
      issuer: "https://idp.example",
    })
    return { sub: claims.sub }
  },
})
