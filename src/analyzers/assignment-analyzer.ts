import type { AssignmentPattern } from '../types.js'
import * as t from '@babel/types'
import { getBase } from '../utils/expression-helpers.js'
import { isVoidZero } from '../utils/type-guards.js'

/**
 * Parses assignment patterns from conditional expressions
 */
export function parseAssignmentPattern(node: t.ConditionalExpression): AssignmentPattern | null {
  const { test, consequent, alternate } = node

  if (!isVoidZero(consequent)) {
    return null
  }

  if (!t.isLogicalExpression(test) || test.operator !== '||') {
    return null
  }

  const { left } = test
  let assignmentExpr: t.Expression | null = null
  let assignedVar: t.Identifier | null = null

  if (t.isBinaryExpression(left) && left.operator === '===') {
    if (t.isNullLiteral(left.left) && t.isAssignmentExpression(left.right)) {
      assignmentExpr = left.right.right
      assignedVar = left.right.left as t.Identifier
    }
  }

  if (!assignmentExpr || !assignedVar) {
    return null
  }

  if (getBase(alternate) !== assignedVar.name) {
    return null
  }

  return {
    assignedExpr: assignmentExpr,
    assignedVar,
    targetExpr: alternate,
  }
}
