import * as t from '@babel/types'
import { isVoidZero } from './type-guards.js'

/**
 * Gets the checked expression from a binary expression
 */
export function getCheckedExpression(node: t.Node): t.Expression | null {
  if (!t.isBinaryExpression(node))
    return null

  const { left, right } = node

  if (t.isNullLiteral(left) || isVoidZero(left)) {
    return right
  }
  else if (t.isNullLiteral(right) || isVoidZero(right)) {
    return left as t.Expression
  }

  return null
}

/**
 * Gets the base identifier name from an expression
 */
export function getBase(expr: t.Node): string | null {
  if (t.isIdentifier(expr))
    return expr.name
  if (t.isMemberExpression(expr))
    return getBase(expr.object)
  if (t.isCallExpression(expr))
    return getBase(expr.callee)
  return null
}

/**
 * Flattens logical OR expressions into an array
 */
export function flattenLogicalOr(node: t.Node): t.Node[] {
  const checks: t.Node[] = []
  let cur = node

  while (t.isLogicalExpression(cur, { operator: '||' })) {
    checks.unshift(cur.right)
    cur = cur.left
  }

  checks.unshift(cur)
  return checks
}
