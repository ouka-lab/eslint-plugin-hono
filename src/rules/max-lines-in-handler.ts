import type { TSESTree } from '@typescript-eslint/utils';
import { createRule } from '../utils';
import { createHandlerResolver } from '../handlers';
import type { FunctionNode } from '../handlers';

type Options = [
  {
    max?: number;
    skipBlankLines?: boolean;
    skipComments?: boolean;
  },
];
type MessageIds = 'tooManyLines';

const DEFAULT_MAX = 40;

export const maxLinesInHandler = createRule<Options, MessageIds>({
  name: 'max-lines-in-handler',
  meta: {
    type: 'suggestion',
    docs: {
      description:
        'Enforce a maximum number of lines in a single route handler',
    },
    schema: [
      {
        type: 'object',
        properties: {
          max: {
            type: 'integer',
            minimum: 1,
          },
          skipBlankLines: {
            type: 'boolean',
          },
          skipComments: {
            type: 'boolean',
          },
        },
        additionalProperties: false,
      },
    ],
    messages: {
      tooManyLines:
        'Route handler has too many lines ({{count}}). Maximum allowed is {{max}}.',
    },
  },
  defaultOptions: [{ max: DEFAULT_MAX }],
  create(context, [options]) {
    const max = options.max ?? DEFAULT_MAX;
    const skipBlankLines = options.skipBlankLines ?? false;
    const skipComments = options.skipComments ?? false;
    const sourceCode = context.sourceCode;
    const { getHandlers } = createHandlerResolver(sourceCode);

    /** Functions known to be used as route handlers. */
    const handlers = new Set<FunctionNode>();

    /**
     * 1-based numbers of the lines that hold nothing but comments. A line
     * that mixes code and a comment is code, so it is not in this set.
     */
    function getCommentOnlyLines(): Set<number> {
      const lines = new Set<number>();
      for (const comment of sourceCode.getAllComments()) {
        const { start, end } = comment.loc;
        // Lines strictly inside a block comment hold only comment text.
        for (let line = start.line + 1; line < end.line; line++) lines.add(line);
        const before = sourceCode.lines[start.line - 1].slice(0, start.column);
        const after = sourceCode.lines[end.line - 1].slice(end.column);
        if (before.trim() === '' && start.line !== end.line) lines.add(start.line);
        if (after.trim() === '' && start.line !== end.line) lines.add(end.line);
        if (start.line === end.line && before.trim() === '' && after.trim() === '') {
          lines.add(start.line);
        }
      }
      return lines;
    }

    function countLines(
      handler: TSESTree.Node,
      commentLines: Set<number>,
    ): number {
      const { start, end } = handler.loc;
      let count = 0;
      for (let line = start.line; line <= end.line; line++) {
        if (skipBlankLines && sourceCode.lines[line - 1].trim() === '') continue;
        if (skipComments && commentLines.has(line)) continue;
        count++;
      }
      return count;
    }

    return {
      CallExpression(node) {
        for (const handler of getHandlers(node)) handlers.add(handler);
      },
      // Handlers are usually defined before the route that uses them, so
      // the verdict waits until every function and route has been seen.
      'Program:exit'() {
        const commentLines = skipComments ? getCommentOnlyLines() : new Set<number>();
        for (const handler of handlers) {
          const count = countLines(handler, commentLines);
          if (count <= max) continue;
          context.report({
            node: handler,
            // Highlight only the handler's head (`(c) =>` / `function h(c)`),
            // not the whole body.
            loc: { start: handler.loc.start, end: handler.body.loc.start },
            messageId: 'tooManyLines',
            data: { count, max },
          });
        }
      },
    };
  },
});
