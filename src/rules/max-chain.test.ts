import { RuleTester } from 'eslint';
import { maxChain } from './max-chain';
import * as parser from '@typescript-eslint/parser';

const ruleTester = new RuleTester({
  languageOptions: {
    parser,
  },
});

const gets = (n: number) =>
  Array.from({ length: n }, (_, i) => `.get('/p${i}', (c) => c.text('${i}'))`).join('');

ruleTester.run('max-chain', maxChain as unknown as import('eslint').Rule.RuleModule, {
  valid: [
    // Exactly at the default limit (8)
    `const app = new Hono()${gets(8)};`,
    // Split with basePath(): each instance stays short
    `
      const users = new Hono().basePath('/users')${gets(5)};
      const posts = new Hono().basePath('/posts')${gets(5)};
      const app = new Hono().route('/', users).route('/', posts);
    `,
    // Separate statements are not one chain
    `
      const app = new Hono();
      app.get('/a', h);
      app.get('/b', h);
      app.get('/c', h);
    `,
    // Not a Hono instance
    `const x = list.map(a).filter(b).map(c).filter(d).map(e).filter(f).map(g).filter(h).map(i);`,
    `const x = builder${gets(12)};`,
    // basePath() chain at the limit
    `const api = new Hono().basePath('/api')${gets(8)};`,
    // Custom max, at the limit
    {
      code: `const app = new Hono()${gets(2)};`,
      options: [{ max: 2 }],
    },
  ],
  invalid: [
    {
      code: `const app = new Hono()${gets(9)};`,
      errors: [{ messageId: 'tooLongChain', data: { count: 9, max: 8 } }],
    },
    // use() and route() count too
    {
      code: `export const app = new Hono().use(a).use(b).post('/x', h).use(c).get('/y', h).get('/z', h).use(d).get('/w', h).route('/v', sub);`,
      errors: [{ messageId: 'tooLongChain', data: { count: 9, max: 8 } }],
    },
    // Custom max
    {
      code: `const app = new Hono()${gets(3)};`,
      options: [{ max: 2 }],
      errors: [{ messageId: 'tooLongChain', data: { count: 3, max: 2 } }],
    },
    // Type assertions in the chain
    {
      code: `const app = (new Hono()${gets(2)} as Hono)${gets(2)};`,
      options: [{ max: 3 }],
      errors: [{ messageId: 'tooLongChain', data: { count: 4, max: 3 } }],
    },
    // basePath() starts a new instance: calls after it are counted
    {
      code: `const api = new Hono().basePath('/api')${gets(9)};`,
      errors: [{ messageId: 'tooLongChain', data: { count: 9, max: 8 } }],
    },
    {
      code: `const api = new Hono().use(a).basePath('/api')${gets(3)};`,
      options: [{ max: 2 }],
      errors: [{ messageId: 'tooLongChain', data: { count: 3, max: 2 } }],
    },
    {
      code: `const api = new Hono().basePath('/api'); api${gets(3)};`,
      options: [{ max: 2 }],
      errors: [{ messageId: 'tooLongChain', data: { count: 3, max: 2 } }],
    },
    // basePath() const variable with default options
    {
      code: `const app = new Hono().basePath('/api'); app${gets(9)};`,
      errors: [{ messageId: 'tooLongChain', data: { count: 9, max: 8 } }],
    },
    // A fluent const initializer still makes the variable a Hono instance
    {
      code: `const app = new Hono().use(h); app${gets(3)};`,
      options: [{ max: 2 }],
      errors: [{ messageId: 'tooLongChain', data: { count: 3, max: 2 } }],
    },
    {
      code: `const app = (new Hono().use(h).get('/a', h) as Hono); app${gets(3)};`,
      options: [{ max: 2 }],
      errors: [{ messageId: 'tooLongChain', data: { count: 3, max: 2 } }],
    },
    // Wrapped prefix already over max: one report, at the first call over the limit
    {
      code: `(new Hono().get('/a', h).get('/b', h) as Hono).get('/c', h);`,
      options: [{ max: 1 }],
      errors: [{ messageId: 'tooLongChain', data: { count: 3, max: 1 }, line: 1, column: 26 }],
    },
    // The wrapped prefix alone is over the limit: still one report, not two
    {
      code: `const app = (new Hono()${gets(4)} as Hono).get('/last', h);`,
      options: [{ max: 3 }],
      errors: [{ messageId: 'tooLongChain', data: { count: 5, max: 3 } }],
    },
    {
      code: `const app = (new Hono()${gets(4)}!).get('/last', h);`,
      options: [{ max: 3 }],
      errors: [{ messageId: 'tooLongChain', data: { count: 5, max: 3 } }],
    },
    // Chain on an existing const instance
    {
      code: `const app = new Hono(); app${gets(4)};`,
      options: [{ max: 3 }],
      errors: [{ messageId: 'tooLongChain', data: { count: 4, max: 3 } }],
    },
    // Reported once per chain, and nested chains are counted independently
    {
      code: `const app = new Hono().get('/a', (c) => { const sub = new Hono()${gets(3)}; return c.text('') })${gets(2)};`,
      options: [{ max: 2 }],
      errors: [
        { messageId: 'tooLongChain', data: { count: 3, max: 2 } },
        { messageId: 'tooLongChain', data: { count: 3, max: 2 } },
      ],
    },
  ],
});
