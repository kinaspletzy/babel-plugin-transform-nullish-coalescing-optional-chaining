import * as t from '@babel/types'

/**
 * Checks if a node is a null check binary expression
 */
export function isNullCheck(node: t.Node): node is t.BinaryExpression {
  return (
    t.isBinaryExpression(node)
    && ['===', '=='].includes(node.operator)
    && t.isNullLiteral(node.left)
  )
}

/**
 * Checks if a node is void 0 expression
 */
export function isVoidZero(node: t.Node): node is t.UnaryExpression {
  return (
    t.isUnaryExpression(node)
    && node.operator === 'void'
    && t.isNumericLiteral(node.argument)
    && node.argument.value === 0
  )
}

/**
 * Checks if a node is a null or undefined check
 */
export function isNullOrUndefinedCheck(node: t.Node): boolean {
  if (!t.isBinaryExpression(node))
    return false

  const { left, right, operator } = node
  if (operator !== '==' && operator !== '===')
    return false

  return (
    t.isNullLiteral(left) || t.isNullLiteral(right)
    || isVoidZero(left) || isVoidZero(right)
  )
}
