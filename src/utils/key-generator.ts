import * as t from '@babel/types'

/**
 * Generates a unique key for an expression to enable comparison
 */
export function generateExpressionKey(expr: t.Node): string {
  if (t.isIdentifier(expr)) {
    return `id:${expr.name}`
  }

  if (t.isMemberExpression(expr)) {
    const obj = generateExpressionKey(expr.object)
    const prop = expr.computed
      ? `[${generateExpressionKey(expr.property)}]`
      : `.${(expr.property as t.Identifier).name}`
    return `${obj}${prop}`
  }

  if (t.isCallExpression(expr)) {
    const callee = generateExpressionKey(expr.callee)
    const args = expr.arguments
      .map(arg => generateExpressionKey(arg))
      .join(',')
    return `${callee}(${args})`
  }

  if (t.isOptionalMemberExpression(expr)) {
    const objectKey = generateExpressionKey(expr.object)
    const propertyKey = expr.computed
      ? `[${generateExpressionKey(expr.property)}]`
      : `.${(expr.property as t.Identifier).name}`
    return `${objectKey}${propertyKey}`
  }

  if (t.isOptionalCallExpression(expr)) {
    const calleeKey = generateExpressionKey(expr.callee)
    const argsKey = expr.arguments
      .map(arg => generateExpressionKey(arg))
      .join(',')
    return `${calleeKey}(${argsKey})`
  }

  return `unknown:${expr.type}`
}
