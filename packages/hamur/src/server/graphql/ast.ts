export interface Location {
  start: number
  end: number
  line: number
  column: number
}

interface Base<K extends string> {
  readonly kind: K
  readonly loc: Location
}

export type OperationType = "query" | "mutation" | "subscription"

export interface NameNode extends Base<"Name"> {
  readonly value: string
}

export interface DocumentNode extends Base<"Document"> {
  readonly definitions: ReadonlyArray<DefinitionNode>
}

export type DefinitionNode = ExecutableDefinitionNode | TypeSystemDefinitionNode | TypeSystemExtensionNode
export type ExecutableDefinitionNode = OperationDefinitionNode | FragmentDefinitionNode

export interface OperationDefinitionNode extends Base<"OperationDefinition"> {
  readonly operation: OperationType
  readonly description?: StringValueNode
  readonly name?: NameNode
  readonly variableDefinitions: ReadonlyArray<VariableDefinitionNode>
  readonly directives: ReadonlyArray<DirectiveNode>
  readonly selectionSet: SelectionSetNode
}

export interface VariableDefinitionNode extends Base<"VariableDefinition"> {
  readonly description?: StringValueNode
  readonly variable: VariableNode
  readonly type: TypeNode
  readonly defaultValue?: ConstValueNode
  readonly directives: ReadonlyArray<DirectiveNode>
}

export interface VariableNode extends Base<"Variable"> {
  readonly name: NameNode
}

export interface SelectionSetNode extends Base<"SelectionSet"> {
  readonly selections: ReadonlyArray<SelectionNode>
}

export type SelectionNode = FieldNode | FragmentSpreadNode | InlineFragmentNode

export interface FieldNode extends Base<"Field"> {
  readonly alias?: NameNode
  readonly name: NameNode
  readonly arguments: ReadonlyArray<ArgumentNode>
  readonly directives: ReadonlyArray<DirectiveNode>
  readonly selectionSet?: SelectionSetNode
}

export interface ArgumentNode extends Base<"Argument"> {
  readonly name: NameNode
  readonly value: ValueNode
}

export interface FragmentSpreadNode extends Base<"FragmentSpread"> {
  readonly name: NameNode
  readonly directives: ReadonlyArray<DirectiveNode>
}

export interface InlineFragmentNode extends Base<"InlineFragment"> {
  readonly typeCondition?: NamedTypeNode
  readonly directives: ReadonlyArray<DirectiveNode>
  readonly selectionSet: SelectionSetNode
}

export interface FragmentDefinitionNode extends Base<"FragmentDefinition"> {
  readonly description?: StringValueNode
  readonly name: NameNode
  readonly typeCondition: NamedTypeNode
  readonly directives: ReadonlyArray<DirectiveNode>
  readonly selectionSet: SelectionSetNode
}

export interface IntValueNode extends Base<"IntValue"> {
  readonly value: string
}
export interface FloatValueNode extends Base<"FloatValue"> {
  readonly value: string
}
export interface StringValueNode extends Base<"StringValue"> {
  readonly value: string
  readonly block: boolean
}
export interface BooleanValueNode extends Base<"BooleanValue"> {
  readonly value: boolean
}
export interface NullValueNode extends Base<"NullValue"> {}
export interface EnumValueNode extends Base<"EnumValue"> {
  readonly value: string
}
export interface ListValueNode extends Base<"ListValue"> {
  readonly values: ReadonlyArray<ValueNode>
}
export interface ObjectValueNode extends Base<"ObjectValue"> {
  readonly fields: ReadonlyArray<ObjectFieldNode>
}
export interface ObjectFieldNode extends Base<"ObjectField"> {
  readonly name: NameNode
  readonly value: ValueNode
}

export interface ConstListValueNode extends Base<"ListValue"> {
  readonly values: ReadonlyArray<ConstValueNode>
}
export interface ConstObjectValueNode extends Base<"ObjectValue"> {
  readonly fields: ReadonlyArray<ConstObjectFieldNode>
}
export interface ConstObjectFieldNode extends Base<"ObjectField"> {
  readonly name: NameNode
  readonly value: ConstValueNode
}
export type ConstValueNode =
  | IntValueNode
  | FloatValueNode
  | StringValueNode
  | BooleanValueNode
  | NullValueNode
  | EnumValueNode
  | ConstListValueNode
  | ConstObjectValueNode
export type ValueNode =
  | VariableNode
  | IntValueNode
  | FloatValueNode
  | StringValueNode
  | BooleanValueNode
  | NullValueNode
  | EnumValueNode
  | ListValueNode
  | ObjectValueNode

export interface DirectiveNode extends Base<"Directive"> {
  readonly name: NameNode
  readonly arguments: ReadonlyArray<ArgumentNode>
}

export interface NamedTypeNode extends Base<"NamedType"> {
  readonly name: NameNode
}
export interface ListTypeNode extends Base<"ListType"> {
  readonly type: TypeNode
}
export interface NonNullTypeNode extends Base<"NonNullType"> {
  readonly type: NamedTypeNode | ListTypeNode
}
export type TypeNode = NamedTypeNode | ListTypeNode | NonNullTypeNode

export type TypeSystemDefinitionNode = SchemaDefinitionNode | TypeDefinitionNode | DirectiveDefinitionNode
export type TypeDefinitionNode =
  | ScalarTypeDefinitionNode
  | ObjectTypeDefinitionNode
  | InterfaceTypeDefinitionNode
  | UnionTypeDefinitionNode
  | EnumTypeDefinitionNode
  | InputObjectTypeDefinitionNode

export interface SchemaDefinitionNode extends Base<"SchemaDefinition"> {
  readonly description?: StringValueNode
  readonly directives: ReadonlyArray<DirectiveNode>
  readonly operationTypes: ReadonlyArray<OperationTypeDefinitionNode>
}
export interface OperationTypeDefinitionNode extends Base<"OperationTypeDefinition"> {
  readonly operation: OperationType
  readonly type: NamedTypeNode
}
export interface ScalarTypeDefinitionNode extends Base<"ScalarTypeDefinition"> {
  readonly description?: StringValueNode
  readonly name: NameNode
  readonly directives: ReadonlyArray<DirectiveNode>
}
export interface ObjectTypeDefinitionNode extends Base<"ObjectTypeDefinition"> {
  readonly description?: StringValueNode
  readonly name: NameNode
  readonly interfaces: ReadonlyArray<NamedTypeNode>
  readonly directives: ReadonlyArray<DirectiveNode>
  readonly fields: ReadonlyArray<FieldDefinitionNode>
}
export interface FieldDefinitionNode extends Base<"FieldDefinition"> {
  readonly description?: StringValueNode
  readonly name: NameNode
  readonly arguments: ReadonlyArray<InputValueDefinitionNode>
  readonly type: TypeNode
  readonly directives: ReadonlyArray<DirectiveNode>
}
export interface InputValueDefinitionNode extends Base<"InputValueDefinition"> {
  readonly description?: StringValueNode
  readonly name: NameNode
  readonly type: TypeNode
  readonly defaultValue?: ConstValueNode
  readonly directives: ReadonlyArray<DirectiveNode>
}
export interface InterfaceTypeDefinitionNode extends Base<"InterfaceTypeDefinition"> {
  readonly description?: StringValueNode
  readonly name: NameNode
  readonly interfaces: ReadonlyArray<NamedTypeNode>
  readonly directives: ReadonlyArray<DirectiveNode>
  readonly fields: ReadonlyArray<FieldDefinitionNode>
}
export interface UnionTypeDefinitionNode extends Base<"UnionTypeDefinition"> {
  readonly description?: StringValueNode
  readonly name: NameNode
  readonly directives: ReadonlyArray<DirectiveNode>
  readonly types: ReadonlyArray<NamedTypeNode>
}
export interface EnumTypeDefinitionNode extends Base<"EnumTypeDefinition"> {
  readonly description?: StringValueNode
  readonly name: NameNode
  readonly directives: ReadonlyArray<DirectiveNode>
  readonly values: ReadonlyArray<EnumValueDefinitionNode>
}
export interface EnumValueDefinitionNode extends Base<"EnumValueDefinition"> {
  readonly description?: StringValueNode
  readonly name: NameNode
  readonly directives: ReadonlyArray<DirectiveNode>
}
export interface InputObjectTypeDefinitionNode extends Base<"InputObjectTypeDefinition"> {
  readonly description?: StringValueNode
  readonly name: NameNode
  readonly directives: ReadonlyArray<DirectiveNode>
  readonly fields: ReadonlyArray<InputValueDefinitionNode>
}
export interface DirectiveDefinitionNode extends Base<"DirectiveDefinition"> {
  readonly description?: StringValueNode
  readonly name: NameNode
  readonly arguments: ReadonlyArray<InputValueDefinitionNode>
  readonly directives: ReadonlyArray<DirectiveNode>
  readonly repeatable: boolean
  readonly locations: ReadonlyArray<NameNode>
}

export type TypeSystemExtensionNode = SchemaExtensionNode | TypeExtensionNode | DirectiveExtensionNode
export interface DirectiveExtensionNode extends Base<"DirectiveExtension"> {
  readonly name: NameNode
  readonly directives: ReadonlyArray<DirectiveNode>
}
export type TypeExtensionNode =
  | ScalarTypeExtensionNode
  | ObjectTypeExtensionNode
  | InterfaceTypeExtensionNode
  | UnionTypeExtensionNode
  | EnumTypeExtensionNode
  | InputObjectTypeExtensionNode

export interface SchemaExtensionNode extends Base<"SchemaExtension"> {
  readonly directives: ReadonlyArray<DirectiveNode>
  readonly operationTypes: ReadonlyArray<OperationTypeDefinitionNode>
}
export interface ScalarTypeExtensionNode extends Base<"ScalarTypeExtension"> {
  readonly name: NameNode
  readonly directives: ReadonlyArray<DirectiveNode>
}
export interface ObjectTypeExtensionNode extends Base<"ObjectTypeExtension"> {
  readonly name: NameNode
  readonly interfaces: ReadonlyArray<NamedTypeNode>
  readonly directives: ReadonlyArray<DirectiveNode>
  readonly fields: ReadonlyArray<FieldDefinitionNode>
}
export interface InterfaceTypeExtensionNode extends Base<"InterfaceTypeExtension"> {
  readonly name: NameNode
  readonly interfaces: ReadonlyArray<NamedTypeNode>
  readonly directives: ReadonlyArray<DirectiveNode>
  readonly fields: ReadonlyArray<FieldDefinitionNode>
}
export interface UnionTypeExtensionNode extends Base<"UnionTypeExtension"> {
  readonly name: NameNode
  readonly directives: ReadonlyArray<DirectiveNode>
  readonly types: ReadonlyArray<NamedTypeNode>
}
export interface EnumTypeExtensionNode extends Base<"EnumTypeExtension"> {
  readonly name: NameNode
  readonly directives: ReadonlyArray<DirectiveNode>
  readonly values: ReadonlyArray<EnumValueDefinitionNode>
}
export interface InputObjectTypeExtensionNode extends Base<"InputObjectTypeExtension"> {
  readonly name: NameNode
  readonly directives: ReadonlyArray<DirectiveNode>
  readonly fields: ReadonlyArray<InputValueDefinitionNode>
}

export type SchemaCoordinateNode =
  | TypeCoordinateNode
  | MemberCoordinateNode
  | ArgumentCoordinateNode
  | DirectiveCoordinateNode
  | DirectiveArgumentCoordinateNode

export interface TypeCoordinateNode extends Base<"TypeCoordinate"> {
  readonly name: NameNode
}
export interface MemberCoordinateNode extends Base<"MemberCoordinate"> {
  readonly name: NameNode
  readonly memberName: NameNode
}
export interface ArgumentCoordinateNode extends Base<"ArgumentCoordinate"> {
  readonly name: NameNode
  readonly fieldName: NameNode
  readonly fieldArgumentName: NameNode
}
export interface DirectiveCoordinateNode extends Base<"DirectiveCoordinate"> {
  readonly name: NameNode
}
export interface DirectiveArgumentCoordinateNode extends Base<"DirectiveArgumentCoordinate"> {
  readonly name: NameNode
  readonly argumentName: NameNode
}
