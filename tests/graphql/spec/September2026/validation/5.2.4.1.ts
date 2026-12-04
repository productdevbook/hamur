import type { RuleCases } from "./types.ts"

const schema = `type Query {
  hello: String
}

type Message {
  body: String
  sender: String
}

type SubscriptionRoot {
  newMessage: Message
  disallowedSecondRootField: String
}
`

export default {
  valid: [
    {
      name: "Example № 117: one root field",
      schema,
      subscription: true,
      source: `subscription sub {
  newMessage {
    body
    sender
  }
}
`,
    },
    {
      name: "Example № 118: one root field through a fragment",
      schema,
      subscription: true,
      source: `subscription sub {
  ...newMessageFields
}

fragment newMessageFields on Subscription {
  newMessage {
    body
    sender
  }
}
`,
    },
  ],
  invalid: [
    {
      name: "Hamur: an anonymous subscription with no selection",
      schema,
      subscription: true,
      source: `subscription {}
`,
      errors: [{ message: "Anonymous Subscription must select exactly one top level field.", at: ["{}"] }],
    },
    {
      name: "Hamur: a named subscription with no selection",
      schema,
      subscription: true,
      source: `subscription sub {}
`,
      errors: [{ message: 'Subscription "sub" must select exactly one top level field.', at: ["{}"] }],
    },
    {
      name: "Hamur: a subscription that only spreads an empty fragment",
      schema,
      subscription: true,
      source: `subscription sub {
  ...empty
}

fragment empty on Subscription {}
`,
      errors: [{ message: 'Subscription "sub" must select exactly one top level field.', at: ["{\n  ...empty"] }],
    },
    {
      name: "Counter Example № 119: a second root field",
      schema,
      subscription: true,
      source: `subscription sub {
  newMessage {
    body
    sender
  }
  disallowedSecondRootField
}
`,
      errors: [
        { message: 'Subscription "sub" must select only one top level field.', at: ["disallowedSecondRootField"] },
      ],
    },
    {
      name: "Counter Example № 120: a second root field through a fragment",
      schema,
      subscription: true,
      source: `subscription sub {
  ...multipleSubscriptions
}

fragment multipleSubscriptions on Subscription {
  newMessage {
    body
    sender
  }
  disallowedSecondRootField
}
`,
      errors: [
        { message: 'Subscription "sub" must select only one top level field.', at: ["disallowedSecondRootField"] },
      ],
    },
    {
      name: "Counter Example № 121: @skip and @include in the root selection set",
      schema,
      subscription: true,
      source: `subscription requiredRuntimeValidation($bool: Boolean!) {
  newMessage @include(if: $bool) {
    body
    sender
  }
  disallowedSecondRootField @skip(if: $bool)
}
`,
      errors: [
        {
          message:
            'Subscription "requiredRuntimeValidation" must not use the @include directive in the root selection set.',
          at: ["@include"],
        },
        {
          message:
            'Subscription "requiredRuntimeValidation" must not use the @skip directive in the root selection set.',
          at: ["@skip"],
        },
        {
          message: 'Subscription "requiredRuntimeValidation" must select only one top level field.',
          at: ["disallowedSecondRootField @skip"],
        },
      ],
    },
    {
      name: "Counter Example № 122: an introspection root field",
      schema,
      subscription: true,
      source: `subscription sub {
  __typename
}
`,
      errors: [{ message: 'Subscription "sub" must not select an introspection top level field.', at: ["__typename"] }],
    },
  ],
} satisfies RuleCases
