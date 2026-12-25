import { createRule } from '../utils';
import { createHandlerResolver } from '../handlers';
import type { FunctionNode } from '../handlers';

type Options = [
  {
    max?: number;
  },
];
type MessageIds = 'tooManyReturns';

const DEFAULT_MAX = 5;

export const maxReturn = createRule<Options, MessageIds>({
  name: 'max-return',
  meta: {
    type: 'suggestion',
    docs: {
      description:
        'Enforce a maximum number of return statements in a single route handler',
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
      tooManyReturns:
        'Route handler has too many return statements ({{count}}). Maximum allowed is {{max}}.',
    },
  },
  defaultOptions: [{ max: DEFAULT_MAX }],
  create(context, [options]) {
    const max = options.max ?? DEFAULT_MAX;
    const { getHandlers } = createHandlerResolver(context.sourceCode);

    /** `return` count per function, for every function in the file. */
    const returnCounts = new Map<FunctionNode, number>();
    /** Every function currently being traversed, innermost last. */
    const functionStack: FunctionNode[] = [];
    /** Functions known to be used as route handlers. */
    const handlers = new Set<FunctionNode>();

    function enterFunction(node: FunctionNode) {
      functionStack.push(node);
      returnCounts.set(node, 0);
    }

    function exitFunction() {
      functionStack.pop();
    }

    return {
      'ArrowFunctionExpression': enterFunction,
      'FunctionExpression': enterFunction,
      'FunctionDeclaration': enterFunction,
      'ArrowFunctionExpression:exit': exitFunction,
      'FunctionExpression:exit': exitFunction,
      'FunctionDeclaration:exit': exitFunction,
      ReturnStatement() {
        // Attribute each return to its innermost function only, so returns
        // inside nested callbacks or helpers never count toward a handler.
        const owner = functionStack[functionStack.length - 1];
        if (owner) returnCounts.set(owner, (returnCounts.get(owner) ?? 0) + 1);
      },
      CallExpression(node) {
        for (const handler of getHandlers(node)) handlers.add(handler);
      },
      // Handlers are usually defined before the route that uses them, so
      // the verdict waits until every function and route has been seen.
      'Program:exit'() {
        for (const handler of handlers) {
          const count = returnCounts.get(handler) ?? 0;
          if (count <= max) continue;
          context.report({
            node: handler,
            // Highlight only the handler's head (`(c) =>` / `function h(c)`),
            // not the whole body.
            loc: { start: handler.loc.start, end: handler.body.loc.start },
            messageId: 'tooManyReturns',
            data: { count, max },
          });
        }
      },
    };
  },
});
