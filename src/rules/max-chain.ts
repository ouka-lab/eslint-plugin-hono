import { ASTUtils, TSESLint, TSESTree } from '@typescript-eslint/utils';
import { createRule } from '../utils';

type Options = [
  {
    max?: number;
  },
];
type MessageIds = 'tooLongChain';

const DEFAULT_MAX = 8;

const { DefinitionType } = TSESLint.Scope;

/** Methods that return the Hono instance they are called on. */
const INSTANCE_METHODS = new Set([
  'get',
  'post',
  'put',
  'delete',
  'options',
  'patch',
  'query',
  'all',
  'on',
  'use',
  'route',
  'mount',
  'onError',
  'notFound',
]);

/** Strip TypeScript-only wrappers: `x as Hono`, `x satisfies Hono`, `x!`, `<Hono>x`. */
function unwrap(node: TSESTree.Node): TSESTree.Node {
  let current = node;
  while (
    current.type === 'TSAsExpression'
    || current.type === 'TSSatisfiesExpression'
    || current.type === 'TSNonNullExpression'
    || current.type === 'TSTypeAssertion'
  ) {
    current = current.expression;
  }
  return current;
}

function isNewHono(node: TSESTree.Node): boolean {
  return node.type === 'NewExpression'
    && node.callee.type === 'Identifier'
    && node.callee.name === 'Hono';
}

type ChainCall = TSESTree.CallExpression & {
  callee: TSESTree.MemberExpression & { property: TSESTree.Identifier };
};

/** `obj.name(...)` with a plain method name that returns the same instance. */
function asInstanceCall(node: TSESTree.Node): ChainCall | null {
  if (
    node.type === 'CallExpression'
    && node.callee.type === 'MemberExpression'
    && !node.callee.computed
    && node.callee.property.type === 'Identifier'
    && INSTANCE_METHODS.has(node.callee.property.name)
  ) {
    return node as ChainCall;
  }
  return null;
}

export const maxChain = createRule<Options, MessageIds>({
  name: 'max-chain',
  meta: {
    type: 'suggestion',
    docs: {
      description:
        'Enforce a maximum number of chained method calls on a single Hono instance',
    },
    schema: [
      {
        type: 'object',
        properties: {
          max: {
            type: 'integer',
            minimum: 1,
          },
        },
        additionalProperties: false,
      },
    ],
    messages: {
      tooLongChain:
        'Hono method chain is too long ({{count}} calls). Maximum allowed is {{max}}; split routes with basePath() or route().',
    },
  },
  defaultOptions: [{ max: DEFAULT_MAX }],
  create(context, [options]) {
    const max = options.max ?? DEFAULT_MAX;
    const sourceCode = context.sourceCode;

    /**
     * Whether an expression is a Hono instance: `new Hono()`, a `const`
     * bound to one, or what `basePath()` / an instance method returns from
     * one. `basePath()` returns a new instance, so it is a root of its own.
     */
    function isHonoExpr(expr: TSESTree.Node, depth = 0): boolean {
      if (depth > 20) return false;
      const node = unwrap(expr);
      if (isNewHono(node)) return true;
      if (node.type === 'Identifier') return isHonoVariable(node, depth + 1);
      if (
        node.type === 'CallExpression'
        && node.callee.type === 'MemberExpression'
        && !node.callee.computed
        && node.callee.property.type === 'Identifier'
        && (node.callee.property.name === 'basePath'
          || INSTANCE_METHODS.has(node.callee.property.name))
      ) {
        return isHonoExpr(node.callee.object, depth + 1);
      }
      return false;
    }

    /** Whether an identifier is a `const` bound to a Hono instance. */
    function isHonoVariable(node: TSESTree.Identifier, depth = 0): boolean {
      const variable = ASTUtils.findVariable(sourceCode.getScope(node), node);
      if (!variable || variable.defs.length !== 1) return false;
      const def = variable.defs[0];
      return def.type === DefinitionType.Variable
        && def.parent.kind === 'const'
        && def.node.id.type === 'Identifier'
        && def.node.init != null
        && isHonoExpr(def.node.init, depth);
    }

    return {
      CallExpression(node) {
        // Only the outermost call of a chain; inner calls are counted from
        // there. Climb TypeScript wrappers first: `(chain as Hono).get()`.
        let top: TSESTree.Node = node;
        while (
          top.parent.type === 'TSAsExpression'
          || top.parent.type === 'TSSatisfiesExpression'
          || top.parent.type === 'TSNonNullExpression'
          || top.parent.type === 'TSTypeAssertion'
        ) {
          top = top.parent;
        }
        const parent = top.parent;
        if (
          parent.type === 'MemberExpression'
          && parent.object === top
          && parent.parent.type === 'CallExpression'
          && asInstanceCall(parent.parent)
        ) {
          return;
        }

        const calls: ChainCall[] = [];
        let current: TSESTree.Node = node;
        for (;;) {
          const call = asInstanceCall(unwrap(current));
          if (!call) break;
          calls.unshift(call);
          current = unwrap(call.callee.object);
        }
        if (calls.length <= max) return;

        // The walk stops at the first non-instance call, e.g. `basePath()`,
        // which starts a new instance: only calls after it are counted.
        if (!isHonoExpr(current)) return;

        context.report({
          node: calls[max].callee.property,
          messageId: 'tooLongChain',
          data: { count: calls.length, max },
        });
      },
    };
  },
});
