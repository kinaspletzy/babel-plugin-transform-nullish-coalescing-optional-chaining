import type { NodePath } from '@babel/traverse'
import { declare } from '@babel/helper-plugin-utils'
import * as t from '@babel/types'
import { parseAssignmentPattern } from './analyzers/assignment-analyzer'
import { findNullishChain, handleLogicalChain } from './analyzers/chain-analyzer'
import { canTransformToOptionalChaining, transformToOptionalChaining } from './transformers/optional-chain-transformer'
import { flattenLogicalOr, getCheckedExpression } from './utils/expression-helpers'
import { isNullCheck } from './utils/type-guards'

import './types.js' // Import type declarations

/**
 * Babel plugin that transforms ternary expressions with null checks
 * into optional chaining syntax
 */
export const Plugin = declare(() => {
  return {
    name: 'babel-plugin-transform-nullish-coalescing-optional-chaining',
    visitor: {
      ConditionalExpression: {
        enter: handleConditionalEnter,
        exit: handleConditionalExit,
      },
      LogicalExpression: handleLogicalExpression,
    },
  }
})
export default Plugin
export function handleLogicalExpression(path: NodePath<t.LogicalExpression>): void {
  if (path.node.operator !== '||')
    return

  const node = path.node
  const parts = flattenLogicalOr(node)
  const chains = findNullishChain(parts)

  if (!chains)
    return

  handleLogicalChain(path as any, parts, chains)
}

/**
 * Handles ConditionalExpression on enter
 */
export function handleConditionalEnter(path: NodePath<t.ConditionalExpression>): void {
  const { node } = path
  const { test, alternate } = node

  if (
    t.isLogicalExpression(test, { operator: '||' })
    && t.isUnaryExpression(node.consequent, { operator: 'void' })
  ) {
    handleLogicalTest(path, test, alternate)
  }
}

/**
 * Handles ConditionalExpression on exit
 */
export function handleConditionalExit(path: NodePath<t.ConditionalExpression>): void {
  const { node } = path
  const { test, alternate } = node

  // Handle simple null checks
  if (isNullCheck(test)) {
    handleSimpleNullCheck(path, test, alternate)
  }

  // Handle assignment patterns
  handleAssignmentPattern(path, node)
}

function handleLogicalTest(
  path: NodePath<t.ConditionalExpression>,
  test: t.LogicalExpression,
  alternate: t.Expression,
): void {
  const testParts = flattenLogicalOr(test)
  const altParts = t.isLogicalExpression(alternate) ? flattenLogicalOr(alternate) : [alternate]

  const parts = [...testParts, ...altParts]
  const chains = findNullishChain(parts)

  if (!chains)
    return

  handleLogicalChain(path, parts, chains)
}

function handleSimpleNullCheck(
  path: NodePath<t.ConditionalExpression>,
  test: t.BinaryExpression,
  alternate: t.Expression,
): void {
  const checkedExpr = getCheckedExpression(test)
  if (!checkedExpr)
    return

  const canTransform = canTransformToOptionalChaining(checkedExpr, alternate)
  if (canTransform) {
    const transformed = transformToOptionalChaining(checkedExpr, alternate)
    if (transformed) {
      path.replaceWith(transformed)
    }
  }
}

function handleAssignmentPattern(
  path: NodePath<t.ConditionalExpression>,
  node: t.ConditionalExpression,
): void {
  const assignmentPattern = parseAssignmentPattern(node)
  if (!assignmentPattern)
    return

  const { assignedExpr, assignedVar, targetExpr } = assignmentPattern
  const transformed = transformToOptionalChaining(
    assignedExpr,
    targetExpr,
    assignedVar,
  )

  if (transformed) {
    path.replaceWith(transformed)
  }
}
