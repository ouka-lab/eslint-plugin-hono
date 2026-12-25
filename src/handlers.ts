import { ASTUtils, TSESLint, TSESTree } from '@typescript-eslint/utils';

const { DefinitionType } = TSESLint.Scope;

const ROUTE_METHODS = new Set([
  'get',
  'post',
  'put',
  'patch',
  'delete',
  'options',
  'all',
  'on',
]);

export type FunctionNode
  = | TSESTree.ArrowFunctionExpression
    | TSESTree.FunctionExpression
    | TSESTree.FunctionDeclaration;

function isFunctionNode(node: TSESTree.Node | null | undefined): node is FunctionNode {
  return (
    node?.type === 'ArrowFunctionExpression'
    || node?.type === 'FunctionExpression'
    || node?.type === 'FunctionDeclaration'
  );
}

/**
 * Build a resolver that finds the route handler functions of a Hono route
 * call (`app.get('/', handler)`), shared by the rules that inspect handlers.
 */
export function createHandlerResolver(sourceCode: Readonly<TSESLint.SourceCode>) {
  /**
   * Resolve an identifier passed as a handler (`app.get('/', handler)`) to
   * the function it names. Only `function handler() {}` and
   * `const handler = () => {}` / `function () {}` are followed: a `let` or
   * `var` may be reassigned, and imports or parameters cannot be inspected.
   */
  function resolveIdentifier(node: TSESTree.Identifier): FunctionNode | null {
    const variable = ASTUtils.findVariable(sourceCode.getScope(node), node);
    if (!variable || variable.defs.length !== 1) return null;
    const def = variable.defs[0];
    if (def.type === DefinitionType.FunctionName) {
      return isFunctionNode(def.node) ? def.node : null;
    }
    if (
      def.type === DefinitionType.Variable
      && def.parent.kind === 'const'
      && def.node.id.type === 'Identifier'
      && isFunctionNode(def.node.init)
    ) {
      return def.node.init;
    }
    return null;
  }

  /** The function an argument is, inline or by name, without looking inside calls. */
  function toFunction(arg: TSESTree.Node): FunctionNode | null {
    if (isFunctionNode(arg)) return arg;
    if (arg.type === 'Identifier') return resolveIdentifier(arg);
    return null;
  }

  /**
   * The functions behind an argument that is already known to sit in a
   * handler position, inline or by name.
   *
   * A call is looked through, so handlers wrapped by a helper are found too:
   * `defineHandler((c) => …)` and the curried
   * `defineHandler({ query })((c, input) => …)` both yield the inner function.
   * Only the function arguments of the call are taken; options objects and
   * the curried factory's own arguments are left alone.
   *
   * This must only run on handler-position arguments. Path and method
   * arguments are told apart with `toFunction`, which never looks inside a
   * call: `'/a'.replace(/a/, () => 'b')` is a path, not a wrapped handler.
   */
  function toHandlers(arg: TSESTree.Node): FunctionNode[] {
    const fn = toFunction(arg);
    if (fn) return [fn];
    if (arg.type === 'CallExpression') {
      return arg.arguments.flatMap(toHandlers);
    }
    return [];
  }

  /**
   * The handler-position arguments of a Hono route call, or `null` when the
   * call does not have the shape of one. The method name alone is not
   * enough — `emitter.on('data', cb)` and `map.get(key)` share it — so the
   * arguments have to match Hono's signatures:
   *
   * - `on(method, path, ...handlers)`: two non-handler arguments first.
   * - `get(path, ...handlers)` and friends: a non-handler first argument,
   *   unless the call is chained onto another route call
   *   (`app.get('/a', h).post(h2)`), where Hono lets the path be omitted.
   */
  function getHandlerArgs(
    node: TSESTree.CallExpression,
  ): TSESTree.CallExpressionArgument[] | null {
    const callee = node.callee;
    if (
      callee.type !== 'MemberExpression'
      || callee.computed
      || callee.property.type !== 'Identifier'
      || !ROUTE_METHODS.has(callee.property.name)
    ) {
      return null;
    }
    const args = node.arguments;
    const isHandler = (arg: TSESTree.CallExpressionArgument) =>
      toFunction(arg) !== null;

    if (callee.property.name === 'on') {
      if (args.length < 3 || isHandler(args[0]) || isHandler(args[1])) {
        return null;
      }
      return args.slice(2);
    }

    if (args.length >= 2 && !isHandler(args[0])) return args.slice(1);

    const receiver = callee.object;
    if (receiver.type === 'CallExpression' && getHandlerArgs(receiver)) {
      return args;
    }
    return null;
  }

  return {
    /** The handler functions of a route call; empty when it is not one. */
    getHandlers(node: TSESTree.CallExpression): FunctionNode[] {
      return (getHandlerArgs(node) ?? []).flatMap(toHandlers);
    },
  };
}
