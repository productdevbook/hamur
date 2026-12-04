export const schema = `
"""The blog."""
type Query {
  "One post by ID."
  post(id: ID!, "Hide drafts." published: Boolean = true, legacy: String @deprecated(reason: "Use id.")): Post
  posts(filter: PostFilter = { tags: ["news"], order: NEWEST }, first: Int = 10): [Post!]!
  search(by: SearchBy!): [SearchResult!]!
  old: String @deprecated
}

type Mutation {
  publish(id: ID!, at: DateTime): Post!
}

"""Something with an ID."""
interface Node {
  id: ID!
}

type Post implements Node {
  id: ID!
  title: String!
  "The tags, never empty."
  tags: [String!]!
  status: Status!
  author: Author
}

type Author implements Node {
  id: ID!
  name: String!
  joined: DateTime!
}

union SearchResult = Post | Author

enum Status {
  DRAFT
  PUBLISHED
  "Kept for old clients."
  ARCHIVED @deprecated(reason: "Use DRAFT.")
}

enum Order {
  NEWEST
  OLDEST
}

input PostFilter {
  tags: [String!]
  order: Order = NEWEST
  authorId: ID
  text: String @deprecated(reason: "Use search.")
}

input SearchBy @oneOf {
  text: String
  tag: String
}

scalar DateTime @specifiedBy(url: "https://scalars.graphql.org/andimarek/date-time.html")

"""Cache hint."""
directive @cache(maxAge: Int = 60, scope: Status) repeatable on FIELD_DEFINITION | OBJECT

directive @legacy @deprecated(reason: "Use @cache.") on FIELD_DEFINITION
`

export const query = `
query IntrospectionQuery {
  __schema {
    description
    queryType { name kind }
    mutationType { name kind }
    subscriptionType { name kind }
    types {
      ...FullType
    }
    directives(includeDeprecated: true) {
      name
      description
      isRepeatable
      isDeprecated
      deprecationReason
      locations
      args(includeDeprecated: true) {
        ...InputValue
      }
    }
  }
}

fragment FullType on __Type {
  kind
  name
  description
  specifiedByURL
  isOneOf
  fields(includeDeprecated: true) {
    name
    description
    args(includeDeprecated: true) {
      ...InputValue
    }
    type {
      ...TypeRef
    }
    isDeprecated
    deprecationReason
  }
  inputFields(includeDeprecated: true) {
    ...InputValue
  }
  interfaces {
    ...TypeRef
  }
  enumValues(includeDeprecated: true) {
    name
    description
    isDeprecated
    deprecationReason
  }
  possibleTypes {
    ...TypeRef
  }
}

fragment InputValue on __InputValue {
  name
  description
  type { ...TypeRef }
  defaultValue
  isDeprecated
  deprecationReason
}

fragment TypeRef on __Type {
  kind
  name
  ofType {
    kind
    name
    ofType {
      kind
      name
      ofType {
        kind
        name
        ofType {
          kind
          name
          ofType {
            kind
            name
            ofType {
              kind
              name
              ofType {
                kind
                name
              }
            }
          }
        }
      }
    }
  }
}
`
