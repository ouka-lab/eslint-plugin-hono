import { RuleTester } from 'eslint';
import { maxLinesInHandler } from './max-lines-in-handler';
import * as parser from '@typescript-eslint/parser';

const ruleTester = new RuleTester({
  languageOptions: {
    parser,
  },
});

/** `n` statement lines. */
const statements = (n: number) =>
  Array.from({ length: n }, (_, i) => `doSomething(${i});`).join('\n');

/** A handler of exactly `total` lines, signature and closing brace included. */
const handlerOf = (total: number, body = '(c) => {') =>
  `${body}\n${statements(total - 2)}\n}`;

ruleTester.run('max-lines-in-handler', maxLinesInHandler as unknown as import('eslint').Rule.RuleModule, {
  valid: [
    // Exactly at the default limit (40)
    `app.get('/', ${handlerOf(40)});`,
    // Expression-bodied handler
    `app.get('/', (c) => c.text('ok'));`,
    // Not a route method
    `something.use('/', ${handlerOf(60)});`,
    // Map#get with a non-function argument is ignored
    `const value = map.get('key');`,
    // Node-style event listeners share the method name but not the shape
    `emitter.on('data', ${handlerOf(60)});`,
    // A long function that is never used as a route handler
    `
      function helper(c) {
        ${statements(60)}
      }
      app.get('/', (c) => c.text('ok'));
    `,
    // let bindings may be reassigned, so they are not followed
    `
      let handler = ${handlerOf(60)};
      app.get('/', handler);
    `,
    // Imported handlers cannot be inspected
    `
      import { handler } from './handler';
      app.get('/', handler);
    `,
    // Custom max
    {
      code: `app.post('/', ${handlerOf(60)});`,
      options: [{ max: 60 }],
    },
    // Blank lines count unless skipBlankLines is set
    {
      code: `
        app.get('/', (c) => {
          a();

          b();

          c();
        });
      `,
      options: [{ max: 5, skipBlankLines: true }],
    },
    // Comment-only lines are skipped with skipComments
    {
      code: `
        app.get('/', (c) => {
          // one
          a();
          /* two */
          /**
           * three
           */
          b();
        });
      `,
      options: [{ max: 4, skipComments: true }],
    },
    // Several comments on one line, with no code, are a comment-only line
    {
      code: `
        app.get('/', (c) => {
          /* first */ /* second */
          // third
          a();
        });
      `,
      options: [{ max: 3, skipComments: true }],
    },
    // Both options together
    {
      code: `
        app.get('/', (c) => {
          // note

          a();
        });
      `,
      options: [{ max: 3, skipBlankLines: true, skipComments: true }],
    },
    // Handler wrapped by a helper, within the limit
    `app.get('/', defineHandler(${handlerOf(40)}));`,
  ],
  invalid: [
    // Callbacks inside a computed path or method list do not hide the handler
    {
      code: `app.get('/report'.replace(/report/, () => 'summary'), ${handlerOf(4)});`,
      options: [{ max: 3 }],
      errors: [{ messageId: 'tooManyLines' }],
    },
    {
      code: `app.on(['GET', 'POST'].filter((m) => enabled(m)), '/x', ${handlerOf(4)});`,
      options: [{ max: 3 }],
      errors: [{ messageId: 'tooManyLines' }],
    },
    // Over the default limit
    {
      code: `app.get('/', ${handlerOf(41)});`,
      errors: [{ messageId: 'tooManyLines', data: { count: 41, max: 40 } }],
    },
    // Custom max
    {
      code: `app.put('/items/:id', function (c) {\n${statements(3)}\n});`,
      options: [{ max: 4 }],
      errors: [{ messageId: 'tooManyLines', data: { count: 5, max: 4 } }],
    },
    // Blank lines and comments count by default
    {
      code: `
        app.get('/', (c) => {
          // one

          a();
        });
      `,
      options: [{ max: 4 }],
      errors: [{ messageId: 'tooManyLines', data: { count: 5, max: 4 } }],
    },
    // skipBlankLines only skips blank lines
    {
      code: `
        app.get('/', (c) => {
          // one

          a();
        });
      `,
      options: [{ max: 3, skipBlankLines: true }],
      errors: [{ messageId: 'tooManyLines', data: { count: 4, max: 3 } }],
    },
    // skipComments only skips comment-only lines; code with a trailing comment still counts
    {
      code: `
        app.get('/', (c) => {
          // one

          a(); // trailing
          /* x */ b();
        });
      `,
      options: [{ max: 4, skipComments: true }],
      errors: [{ messageId: 'tooManyLines', data: { count: 5, max: 4 } }],
    },
    // Comments beside code do not make the line comment-only
    {
      code: `
        app.get('/', (c) => {
          /* first */ a(); /* second */
          /* third */ /* fourth */
          b();
        });
      `,
      options: [{ max: 3, skipComments: true }],
      errors: [{ messageId: 'tooManyLines', data: { count: 4, max: 3 } }],
    },
    // Multi-line block comments are skipped as a whole
    {
      code: `
        app.get('/', (c) => {
          /**
           * doc
           */
          a();
          b();
          c();
        });
      `,
      options: [{ max: 4, skipComments: true }],
      errors: [{ messageId: 'tooManyLines', data: { count: 5, max: 4 } }],
    },
    // A block comment that shares its first and last lines with code is code
    {
      code: `
        app.get('/', (c) => {
          a(); /* start
          middle
          end */ b();
          c();
        });
      `,
      options: [{ max: 4, skipComments: true }],
      errors: [{ messageId: 'tooManyLines', data: { count: 5, max: 4 } }],
    },
    // Chained route without a path
    {
      code: `
        app.get('/a', (c) => c.text('a'))
          .post(${handlerOf(4)});
      `,
      options: [{ max: 3 }],
      errors: [{ messageId: 'tooManyLines', line: 3 }],
    },
    // app.on and multiple handlers: only the offending handler is reported
    {
      code: `
        app.on(['GET', 'POST'], '/x', async (c, next) => {
          await next();
        }, ${handlerOf(4)});
      `,
      options: [{ max: 3 }],
      errors: [{ messageId: 'tooManyLines', line: 4 }],
    },
    // Named handler declared with const
    {
      code: `
        const handler = ${handlerOf(4)};
        app.get('/', handler);
      `,
      options: [{ max: 3 }],
      errors: [{ messageId: 'tooManyLines', data: { count: 4, max: 3 }, line: 2 }],
    },
    // Function declaration used before it is defined (hoisted)
    {
      code: `
        app.post('/', handler);
        function handler(c) {
          ${statements(3)}
        }
      `,
      options: [{ max: 3 }],
      errors: [{ messageId: 'tooManyLines', line: 3 }],
    },
    // Same handler on several routes is reported once
    {
      code: `
        const handler = ${handlerOf(4)};
        app.get('/a', handler);
        app.post('/b', handler);
      `,
      options: [{ max: 3 }],
      errors: [{ messageId: 'tooManyLines' }],
    },
    // Handler wrapped by a helper
    {
      code: `app.get('/', defineHandler(${handlerOf(4)}));`,
      options: [{ max: 3 }],
      errors: [{ messageId: 'tooManyLines' }],
    },
    // Curried helper: the options object is not a handler, the inner function is
    {
      code: `
        app.get('/', defineAuthedHandler({
          query: understanding(parse),
        })(async (c, { query }) => {
          ${statements(3)}
        }));
      `,
      options: [{ max: 4 }],
      errors: [{ messageId: 'tooManyLines', data: { count: 5, max: 4 }, line: 4 }],
    },
    // Nested route handlers are counted independently
    {
      code: `
        app.get('/outer', (c) => {
          sub.get('/inner', (c2) => {
            ${statements(3)}
          });
          return c.text('outer');
        });
      `,
      options: [{ max: 5 }],
      errors: [{ messageId: 'tooManyLines', data: { count: 8, max: 5 }, line: 2 }],
    },
  ],
});
