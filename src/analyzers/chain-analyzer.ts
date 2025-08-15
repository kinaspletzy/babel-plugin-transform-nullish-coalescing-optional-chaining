import type { NodePath } from '@babel/traverse'
import type { AccessPath, NullChainResult, OptionalChain } from '../types.js'
import * as t from '@babel/types'
import { getBase, getCheckedExpression } from '../utils/expression-helpers.js'
import { isNullOrUndefinedCheck } from '../utils/type-guards.js'

/**
 * Finds null/undefined check chains in expression parts
 */
export function findNullishChain(parts: t.Node[]): NullChainResult | null {
  let startIndex = Infinity
  const assignments: NullChainResult['assignments'] = []
  const variableChecks: NullChainResult['variableChecks'] = []

  for (let i = 0; i < parts.length; i++) {
    const current = parts[i]

    if (isNullOrUndefinedCheck(current)) {
      processNullCheck(current, i, assignments, variableChecks)
      startIndex = Math.min(startIndex, i)
    }
    else {
      processNonNullCheck(current, i, assignments, variableChecks)
      if (assignments.length > 0) {
        startIndex = Math.min(startIndex, i)
      }
    }
  }

  if (startIndex === Infinity)
    return null
  const endIndex = findEndIndex(parts, startIndex, variableChecks)
  const isOptional = variableChecks[0].index === 0

  return {
    start: startIndex,
    end: endIndex,
    assignments,
    variableChecks,
    isOptional,
  }
}

/**
 * Builds optional chain info from null chain result
 */
export function buildOptionalChain(chain: NullChainResult): OptionalChain | null {
  const assignments = chain.assignments
  if (assignments.length === 0)
    return null

  const firstAssignment = assignments[0]
  const baseObject = getBase(firstAssignment.expression)
  if (!baseObject)
    return null

  const fullPath = analyzePath(firstAssignment.expression)
  const currentVar = firstAssignment.variable

  for (let i = 1; i < assignments.length; i++) {
    const assignment = assignments[i]
    const exprPath = analyzePath(assignment.expression)
    fullPath.push(...exprPath)

    if (i !== assignments.length - 1) {
      fullPath.push({ type: 'optional' })
    }
  }

  return {
    baseObject,
    path: fullPath,
    finalVariable: currentVar,
    isOptional: chain.isOptional,
  }
}

/**
 * Creates optional chain AST node from chain info
 */
export function createOptionalChain(chainInfo: OptionalChain, path: AccessPath[]): t.Node | null {
  if (!chainInfo?.baseObject)
    return null

  let current: t.Node = t.identifier(chainInfo.baseObject)

  for (let i = 0; i < path.length; i++) {
    const segment = path[i]
    const prev = i > 0 ? path[i - 1] : null
    let optional = prev?.type === 'optional'
    optional = i === 0 ? chainInfo.isOptional : optional

    current = applyPathSegment(current, segment, optional)
  }

  return current
}

/**
 * Analyzes the access path of an expression
 */
function analyzePath(expr: t.Node): AccessPath[] {
  const path: AccessPath[] = []

  function traverse(node: t.Node) {
    if (t.isCallExpression(node)) {
      if (t.isMemberExpression(node.callee)) {
        traverse(node.callee.object)
        if (!node.callee.computed) {
          path.push({
            type: 'property',
            name: node.callee.property as t.Expression,
          })
        }
        path.push({
          type: 'call',
          args: node.arguments,
        })
      }
      else {
        traverse(node.callee)
        path.push({
          type: 'call',
          args: node.arguments,
        })
      }
    }
    else if (t.isMemberExpression(node)) {
      traverse(node.object)
      if (node.computed) {
        path.push({
          type: 'property',
          name: node.property as t.Expression,
          computed: true,
        })
      }
      else {
        path.push({
          type: 'property',
          name: node.property as t.Expression,
        })
      }
    }
    else if (t.isUnaryExpression(node, { operator: '!' })) {
      if (t.isMemberExpression(node.argument)) {
        traverse(node.argument.object)
        if (node.argument.computed) {
          path.push({
            type: 'property',
            name: node.argument,
            computed: true,
          })
        }
        else {
          path.push({
            type: 'negation',
            name: node.argument.property as t.Expression,
          })
        }
      }
    }
  }

  traverse(expr)
  path.push({ type: 'optional' })
  return path
}

function processNullCheck(
  current: t.Node,
  index: number,
  assignments: NullChainResult['assignments'],
  variableChecks: NullChainResult['variableChecks'],
): void {
  const expr = getCheckedExpression(current)

  if (t.isAssignmentExpression(expr, { operator: '=' })) {
    assignments.push({
      index,
      variable: (expr.left as t.Identifier).name,
      expression: expr.right,
      base: getBase(expr.right)!,
    })
  }
  else if (t.isIdentifier(expr)) {
    variableChecks.push({
      index,
      variable: expr.name,
    })
  }
}

function processNonNullCheck(
  current: t.Node,
  index: number,
  assignments: NullChainResult['assignments'],
  variableChecks: NullChainResult['variableChecks'],
): void {
  const lastCheck = variableChecks[variableChecks.length - 1]
  if (!lastCheck)
    return

  const lastVariable = lastCheck.variable
  let base: string | null = null

  if (t.isCallExpression(current)) {
    base = getBase(current.callee)
  }
  else if (t.isMemberExpression(current)) {
    base = getBase(current.object)
  }
  else if (t.isUnaryExpression(current, { operator: '!' }) && t.isMemberExpression(current.argument)) {
    base = getBase(current.argument)
  }

  if (base === lastVariable) {
    assignments.push({
      index,
      variable: base,
      expression: current,
      base: getBase(current)!,
    })
  }
}

function findEndIndex(
  parts: t.Node[],
  startIndex: number,
  variableChecks: NullChainResult['variableChecks'],
): number {
  let endIndex = startIndex
  const lastCheck = variableChecks[variableChecks.length - 1]
  if (!lastCheck)
    return endIndex

  const name = lastCheck.variable

  for (let i = endIndex + 1; i < parts.length; i++) {
    const node = parts[i]

    if (isRelatedToVariable(node, name)) {
      endIndex = i
    }
  }

  return endIndex
}

function isRelatedToVariable(node: t.Node, variableName: string): boolean {
  if ((t.isBinaryExpression(node, { operator: '===' })
    && t.isUnaryExpression(node.left, { operator: 'void' })
    && t.isIdentifier(node.right))
  || (t.isUnaryExpression(node, { operator: '!' })
    && (t.isIdentifier(node.argument)
      || (t.isMemberExpression(node.argument)
        && t.isIdentifier(node.argument.object))))) {
    return true
  }

  if (t.isCallExpression(node) || t.isMemberExpression(node)) {
    const base = getBase(t.isCallExpression(node) ? node.callee : node.object)
    return base === variableName
  }

  return false
}

function applyPathSegment(current: t.Expression, segment: AccessPath, optional: boolean): t.Expression {
  switch (segment.type) {
    case 'property':
      return t.optionalMemberExpression(
        current,
        segment.name,
        segment.computed || false,
        optional,
      )
    case 'call':
      return t.optionalCallExpression(
        current,
        segment.args as t.Expression[],
        optional,
      )
    case 'negation':
      const member = t.optionalMemberExpression(
        current,
        segment.name,
        false,
        optional,
      )
      return t.unaryExpression('!', member)
    case 'optional':
    default:
      return current
  }
}

export function handleLogicalChain(
  path: NodePath<t.ConditionalExpression>,
  parts: t.Node[],
  chain: any,
): void {
  const newParts = [...parts]
  const chainInfo = buildOptionalChain(chain)
  if (!chainInfo)
    return

  const finalPath = [...chainInfo.path]
  const optionalChain = createOptionalChain(chainInfo, finalPath)
  const removeCount = chain.end - chain.start + 1

  if (optionalChain) {
    newParts.splice(chain.start, removeCount, optionalChain)

    const validParts = newParts.filter(p => p != null)

    if (validParts.length === 1) {
      path.replaceWith(validParts[0])
    }
    else if (validParts.length > 1) {
      const result = validParts.reduce((acc, part) => {
        return acc
          ? t.logicalExpression('||', acc as t.Expression, part as t.Expression)
          : part as t.Expression
      })
      path.replaceWith(result)
    }
  }
}
