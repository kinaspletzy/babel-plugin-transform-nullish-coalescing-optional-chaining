import type * as t from '@babel/types'

export interface NullChainResult {
  start: number
  end: number
  assignments: Array<{
    index: number
    variable: string
    expression: t.Node
    base?: string
  }>
  variableChecks: Array<{
    index: number
    variable: string
  }>
  isOptional: boolean
}

export interface AssignmentPattern {
  assignedExpr: t.Expression
  assignedVar: t.Identifier
  targetExpr: t.Expression
}

export type AccessPath
  = | { type: 'call', args: t.Node[] }
    | { type: 'property', name: t.Expression, computed?: boolean }
    | { type: 'negation', name: t.Expression }
    | { type: 'optional' }

export interface OptionalChain {
  baseObject: string
  path: AccessPath[]
  finalVariable: string
  isOptional: boolean
}

export interface TransformResult {
  node: t.Expression
  optional: boolean
}
