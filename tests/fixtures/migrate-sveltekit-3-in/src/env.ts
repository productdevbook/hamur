import { defineEnvVars } from "@sveltejs/kit/env";

export const variables = defineEnvVars({
  GREETING: { description: "What the endpoint says", schema: (value) => value ?? "hello" },
  SHOP: { public: true, schema: (value) => value ?? "The shop" },
});
