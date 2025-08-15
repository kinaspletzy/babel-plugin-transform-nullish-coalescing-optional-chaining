import type { TransformResult } from '../types.js'
import * as t from '@babel/types'
import { generateExpressionKey } from '../utils/key-generator.js'

type Transformer = (node: t.Expression) => TransformResult

/**
 * Checks if an expression can be transformed to optional chaining
 */
export function canTransformToOptionalChaining(
  checkedExpr: t.Expression,
  targetExpr: t.Expression,
): boolean {
  const checkedKey = generateExpressionKey(checkedExpr)

  function checkExpressionChain(node: t.Node): boolean {
    const currentKey = generateExpressionKey(node)

    if (checkedKey === currentKey) {
      return true
    }

    if (t.isMemberExpression(node) || t.isOptionalMemberExpression(node)) {
      return checkExpressionChain(node.object)
    }

    if (t.isCallExpression(node) || t.isOptionalCallExpression(node)) {
      return checkExpressionChain(node.callee)
    }

    return false
  }

  return checkExpressionChain(targetExpr)
}

/**
 * Transforms an expression to use optional chaining
 */
export function transformToOptionalChaining(
  checkedExpr: t.Expression,
  targetExpr: t.Expression,
  variableToReplace: t.Identifier | null = null,
): t.Expression {
  const checkedKey = generateExpressionKey(checkedExpr)

  function transform(node: t.Expression): TransformResult {
    if (variableToReplace && t.isIdentifier(variableToReplace) && t.isIdentifier(node) && node.name === variableToReplace.name) {
      return { node: checkedExpr, optional: true }
    }

    const currentKey = generateExpressionKey(node)

    if (checkedKey === currentKey) {
      return { node, optional: true }
    }

    if (t.isCallExpression(node)) {
      return transformCallExpression(node, transform)
    }

    if (t.isOptionalCallExpression(node)) {
      return transformOptionalCallExpression(node, transform)
    }

    if (t.isMemberExpression(node)) {
      return transformMemberExpression(node, transform)
    }

    if (t.isOptionalMemberExpression(node)) {
      return transformOptionalMemberExpression(node, transform)
    }

    return { node, optional: false }
  }

  const result = transform(targetExpr)
  return result.node
}

function transformCallExpression(node: t.CallExpression, transform: Transformer): TransformResult {
  const calleeResult = transform(node.callee as t.Expression)
  const transformedArgs = node.arguments.map((arg) => {
    const result = transform(arg as t.Expression)
    return result.node
  })

  if (t.isMemberExpression(node.callee)) {
    const res = transform(node.callee.object)
    const callee = t.optionalMemberExpression(
      res.node,
      node.callee.property as t.Identifier,
      node.callee.computed,
      res.optional,
    )
    return {
      node: t.optionalCallExpression(callee, transformedArgs, calleeResult.optional),
      optional: false,
    }
  }

  return {
    node: t.optionalCallExpression(calleeResult.node, transformedArgs, calleeResult.optional),
    optional: false,
  }
}

function transformOptionalCallExpression(node: t.OptionalCallExpression, transform: Transformer): TransformResult {
  const calleeResult = transform(node.callee)
  const transformedArgs = node.arguments.map((arg) => {
    const result = transform(arg as t.Expression)
    return result.node
  })

  return {
    node: t.optionalCallExpression(
      calleeResult.node,
      transformedArgs,
      calleeResult.optional || node.optional,
    ),
    optional: false,
  }
}

function transformMemberExpression(node: t.MemberExpression, transform: Transformer): TransformResult {
  const res = transform(node.object)

  return {
    node: t.optionalMemberExpression(
      res.node,
      node.property as t.Identifier,
      node.computed,
      res.optional,
    ),
    optional: false,
  }
}

function transformOptionalMemberExpression(node: t.OptionalMemberExpression, transform: Transformer): TransformResult {
  const res = transform(node.object)

  return {
    node: t.optionalMemberExpression(
      res.node,
      node.property,
      node.computed,
      res.optional || node.optional,
    ),
    optional: false,
  }
}
