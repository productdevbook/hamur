import { expect } from "bun:test"
import type { DocumentNode } from "../../../../packages/hamur/src/server/graphql/ast.ts"

export interface DocumentCase {
  name: string
  source: string
  /** Parsed only: the document holds type system definitions, which the printer does not write. */
  typeSystem?: boolean
  check?: (document: DocumentNode) => void
}

export interface ValueCase {
  name: string
  source: string
  value: string
}

export interface InvalidCase {
  name: string
  source: string
  line: number
  column: number
  message: string
}

export interface ResponseCase {
  name: string
  source: string
}

export const documents: DocumentCase[] = [
  {
    name: "Example № 3: descriptions on an operation, its variables and a fragment",
    source: `"""
Request the current status of a time machine and its operator.
You can also check the status for a particular year.
**Warning:** certain years may trigger an anomaly in the space-time continuum.
"""
query GetTimeMachineStatus(
  "The unique serial number of the time machine to inspect."
  $machineId: ID!
  "The year to check the status for."
  $year: Int
) {
  timeMachine(id: $machineId) {
    ...TimeMachineDetails
    status(year: $year)
  }
}

"Details about a time machine and its operator."
fragment TimeMachineDetails on TimeMachine {
  id
  model
  lastMaintenance
  operator {
    name
    licenseLevel
  }
}
`,
  },
  {
    name: "Example № 4: a description on a mutation",
    source: `"""
Mark story 12345 as "liked"
and return the updated number of likes on the story
"""
mutation {
  likeStory(storyID: 12345) {
    story {
      likeCount
    }
  }
}
`,
  },
  {
    name: "Example № 5: the shorthand query",
    source: `{
  field
}
`,
  },
  {
    name: "Example № 6: a selection set of scalar fields",
    source: `{
  id
  firstName
  lastName
}
`,
  },
  {
    name: "Example № 7: nested selection sets",
    source: `{
  me {
    id
    firstName
    lastName
    birthday {
      month
      day
    }
    friends {
      name
    }
  }
}
`,
  },
  {
    name: "Example № 8: comments and two shorthand queries",
    source: `# \`me\` could represent the currently logged in viewer.
{
  me {
    name
  }
}

# \`user\` represents one of many users in a graph of data, referred to by a
# unique identifier.
{
  user(id: 4) {
    name
  }
}
`,
  },
  {
    name: "Example № 9: a field with an argument",
    source: `{
  user(id: 4) {
    id
    name
    profilePic(size: 100)
  }
}
`,
  },
  {
    name: "Example № 10: a field with two arguments",
    source: `{
  user(id: 4) {
    id
    name
    profilePic(width: 100, height: 50)
  }
}
`,
  },
  {
    name: "Example № 11: arguments in one order",
    source: `{
  picture(width: 200, height: 100)
}
`,
  },
  {
    name: "Example № 12: arguments in another order",
    source: `{
  picture(height: 100, width: 200)
}
`,
  },
  {
    name: "Example № 13: aliases",
    source: `{
  user(id: 4) {
    id
    name
    smallPic: profilePic(size: 64)
    bigPic: profilePic(size: 1024)
  }
}
`,
  },
  {
    name: "Example № 15: an alias on a root field",
    source: `{
  zuck: user(id: 4) {
    id
    name
  }
}
`,
  },
  {
    name: "Example № 17: a query without fragments",
    source: `query noFragments {
  user(id: 4) {
    friends(first: 10) {
      id
      name
      profilePic(size: 50)
    }
    mutualFriends(first: 10) {
      id
      name
      profilePic(size: 50)
    }
  }
}
`,
  },
  {
    name: "Example № 18: a query with fragment spreads",
    source: `query withFragments {
  user(id: 4) {
    friends(first: 10) {
      ...friendProfile
    }
    mutualFriends(first: 10) {
      ...friendProfile
    }
  }
}
`,
  },
  {
    name: "Example № 19: a fragment with a description",
    source: `"Fields required to render a friend's profile"
fragment friendProfile on User {
  id
  name
  profilePic(size: 50)
}
`,
  },
  {
    name: "Example № 20: nested fragments",
    source: `query withNestedFragments {
  user(id: 4) {
    friends(first: 10) {
      ...friendFields
    }
    mutualFriends(first: 10) {
      ...friendFields
    }
  }
}

fragment friendFields on User {
  id
  name
  ...standardProfilePic
}

fragment standardProfilePic on User {
  profilePic(size: 50)
}
`,
  },
  {
    name: "Example № 21: fragment spreads on types",
    source: `query FragmentTyping {
  profiles(handles: ["zuck", "coca-cola"]) {
    handle
    ...userFragment
    ...pageFragment
  }
}

fragment userFragment on User {
  friends {
    count
  }
}

fragment pageFragment on Page {
  likers {
    count
  }
}
`,
  },
  {
    name: "Example № 23: inline fragments with type conditions",
    source: `query inlineFragmentTyping {
  profiles(handles: ["zuck", "coca-cola"]) {
    handle
    ... on User {
      friends {
        count
      }
    }
    ... on Page {
      likers {
        count
      }
    }
  }
}
`,
  },
  {
    name: "Example № 24: an inline fragment without a type condition",
    source: `query inlineFragmentNoType($expandedInfo: Boolean) {
  user(handle: "zuck") {
    id
    name
    ... @include(if: $expandedInfo) {
      firstName
      lastName
      birthday
    }
  }
}
`,
  },
  {
    name: "Example № 25: a block string argument",
    source: `mutation {
  sendEmail(message: """
    Hello,
      World!

    Yours,
      GraphQL.
  """)
}
`,
  },
  {
    name: "Example № 26: the same argument as a quoted string",
    source: `mutation {
  sendEmail(message: "Hello,\\n  World!\\n\\nYours,\\n  GraphQL.")
}
`,
  },
  {
    name: "Example № 29: a null argument and an omitted one",
    source: `{
  field(arg: null)
  field
}
`,
  },
  {
    name: "Example № 30: an input object literal",
    source: `{
  nearestThing(location: { lon: 12.43, lat: -53.211 })
}
`,
  },
  {
    name: "Example № 31: an input object literal with its fields in another order",
    source: `{
  nearestThing(location: { lat: -53.211, lon: 12.43 })
}
`,
  },
  {
    name: "Example № 32: a description on a variable definition",
    source: `query getZuckProfile(
  "The size of the profile picture to fetch."
  $devicePicSize: Int
) {
  user(id: 4) {
    id
    name
    profilePic(size: $devicePicSize)
  }
}
`,
  },
  {
    name: "Example № 34: directives in one order on a type definition",
    typeSystem: true,
    source: `type Person
  @addExternalFields(source: "profiles")
  @excludeField(name: "photo") {
  name: String
}
`,
    check: (document) => {
      const [definition] = document.definitions
      if (definition?.kind !== "ObjectTypeDefinition") throw new Error("not an object type")
      expect(definition.directives.map((directive) => directive.name.value)).toEqual([
        "addExternalFields",
        "excludeField",
      ])
    },
  },
  {
    name: "Example № 35: the same directives in the other order",
    typeSystem: true,
    source: `type Person
  @excludeField(name: "photo")
  @addExternalFields(source: "profiles") {
  name: String
}
`,
    check: (document) => {
      const [definition] = document.definitions
      if (definition?.kind !== "ObjectTypeDefinition") throw new Error("not an object type")
      expect(definition.directives.map((directive) => directive.name.value)).toEqual([
        "excludeField",
        "addExternalFields",
      ])
    },
  },
  {
    name: "Hamur: an empty selection set on a field, an inline fragment, a fragment, a query and a mutation",
    source: `{
  human {}
  ... on Human {}
  ...none
}

query {}

mutation Change {}

fragment none on Human {}
`,
  },
  {
    name: "Hamur: an empty selection set beside fields",
    source: `{
  a
  human {}
  b {
    c {}
  }
}
`,
  },
]

export const typeSystemDocuments: DocumentCase[] = [
  {
    name: "Hamur: a directive definition with directives before repeatable",
    typeSystem: true,
    source: `directive @tag(x: Int) @deprecated(reason: "no") repeatable on DIRECTIVE_DEFINITION | FIELD_DEFINITION
`,
  },
  {
    name: "Hamur: extend directive with directives",
    typeSystem: true,
    source: `extend directive @tag @deprecated @other(x: 1)
`,
  },
]

export const values: ValueCase[] = [
  {
    name: "Example № 25: a block string drops the common indentation and the blank first and last lines",
    source: `"""
    Hello,
      World!

    Yours,
      GraphQL.
  """`,
    value: "Hello,\n  World!\n\nYours,\n  GraphQL.",
  },
  {
    name: "Example № 26: the quoted string it equals",
    source: `"Hello,\\n  World!\\n\\nYours,\\n  GraphQL."`,
    value: "Hello,\n  World!\n\nYours,\n  GraphQL.",
  },
  {
    name: "Example № 27: a block string that starts and ends with an empty line",
    source: `"""
This starts with and ends with an empty line,
which makes it easier to read.
"""
`,
    value: "This starts with and ends with an empty line,\nwhich makes it easier to read.",
  },
  {
    name: "Counter Example № 28: a block string without empty first and last lines (valid, only harder to read)",
    source: `"""This does not start with or end with any empty lines,
which makes it a little harder to read."""
`,
    value: "This does not start with or end with any empty lines,\nwhich makes it a little harder to read.",
  },
]

export const responses: ResponseCase[] = [
  {
    name: "Example № 14: a JSON document",
    source: `{
  "user": {
    "id": 4,
    "name": "Mark Zuckerberg",
    "smallPic": "https://cdn.site.io/pic-4-64.jpg",
    "bigPic": "https://cdn.site.io/pic-4-1024.jpg"
  }
}
`,
  },
  {
    name: "Example № 16: a JSON document",
    source: `{
  "zuck": {
    "id": 4,
    "name": "Mark Zuckerberg"
  }
}
`,
  },
  {
    name: "Example № 22: a JSON document",
    source: `{
  "profiles": [
    {
      "handle": "zuck",
      "friends": { "count": 1234 }
    },
    {
      "handle": "coca-cola",
      "likers": { "count": 90234512 }
    }
  ]
}
`,
  },
  {
    name: "Example № 33: a JSON document",
    source: `{
  "devicePicSize": 60
}
`,
  },
]

export const invalidDocuments: InvalidCase[] = [
  {
    name: "Hamur: a selection set left open at the end of the document",
    source: "{ human {",
    line: 1,
    column: 10,
    message: "Syntax Error: Expected Name, found <EOF>.",
  },
  {
    name: "Hamur: a selection set with a stray closing brace",
    source: "{ human {} }}",
    line: 1,
    column: 13,
    message: 'Syntax Error: Unexpected "}".',
  },
  {
    name: "Hamur: an extend directive with no directive",
    source: "extend directive @tag",
    line: 1,
    column: 22,
    message: "Syntax Error: Unexpected <EOF>.",
  },
  {
    name: "Hamur: DIRECTIVE_DEFINITION is a location, other names are not",
    source: "directive @a on DIRECTIVE_DEFINITIONS",
    line: 1,
    column: 17,
    message: 'Syntax Error: Unexpected Name "DIRECTIVE_DEFINITIONS".',
  },
]
