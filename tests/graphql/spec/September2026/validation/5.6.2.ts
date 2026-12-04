import type { RuleCases } from "./types.ts"

export default {
  valid: [
    {
      name: "Example № 172: a field the input type defines",
      source: `{
  findDog(searchBy: { name: "Fido" }) {
    name
  }
}
`,
    },
  ],
  invalid: [
    {
      name: "Counter Example № 173: a field the input type does not define",
      source: `{
  findDog(searchBy: { favoriteCookieFlavor: "Bacon" }) {
    name
  }
}
`,
      errors: [
        {
          message: 'Field "favoriteCookieFlavor" is not defined by type "FindDogInput".',
          at: ["favoriteCookieFlavor"],
        },
      ],
    },
    {
      name: "suggestions on name the closest input fields",
      options: { suggestions: true },
      source: `{
  findDog(searchBy: { nmae: "Fido" }) {
    name
  }
}
`,
      errors: [{ message: 'Field "nmae" is not defined by type "FindDogInput". Did you mean "name"?', at: ["nmae"] }],
    },
    {
      name: "suggestions off name no input field the client did not write",
      source: `{
  findDog(searchBy: { nmae: "Fido" }) {
    name
  }
}
`,
      errors: [{ message: 'Field "nmae" is not defined by type "FindDogInput".', at: ["nmae"] }],
    },
  ],
} satisfies RuleCases
