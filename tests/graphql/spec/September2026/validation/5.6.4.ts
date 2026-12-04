import type { RuleCases } from "./types.ts"

export default {
  valid: [
    {
      name: "required input fields provided (derived from the formal specification)",
      source: `mutation {
  addPet(pet: { cat: { name: "Brontie" } }) {
    name
  }
}
`,
    },
  ],
  invalid: [
    {
      name: "a required input field is missing (derived from the formal specification)",
      source: `mutation {
  addPet(pet: { cat: { nickname: "Bronty" } }) {
    name
  }
}
`,
      errors: [{ message: 'Field "CatInput.name" of required type "String!" was not provided.', at: ["{ nickname"] }],
    },
    {
      name: "a required input field is null (derived from the formal specification)",
      source: `mutation {
  addPet(pet: { cat: { name: null } }) {
    name
  }
}
`,
      errors: [{ message: 'Field "CatInput.name" of required type "String!" must not be null.', at: ["null"] }],
    },
  ],
} satisfies RuleCases
