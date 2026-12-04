export type SchemaNode = { "@type": string | string[]; "@id"?: string; [key: string]: unknown }

export type IdentityNode = SchemaNode & { "@type": "Organization" | "Person" | "LocalBusiness"; name: string }

export * from "./schema/helpers.ts"
