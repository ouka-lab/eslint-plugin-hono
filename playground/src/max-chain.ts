// hono/max-chain
// Limit how many methods are chained on a single Hono instance (default: 8).
// docs: https://github.com/ouka-lab/eslint-plugin-hono/blob/master/docs/rules/max-chain.md
import { Hono } from 'hono';

// ❌ max-chain: nine calls in one chain put every middleware and route in one expression
export const everything = new Hono()
  .use(async (_c, next) => next())
  .use(async (_c, next) => next())
  .get('/news', c => c.text('news'))
  .get('/feed', c => c.text('feed'))
  .get('/media', c => c.text('media'))
  .use(async (_c, next) => next())
  .post('/api/media', c => c.text('uploaded'))
  .get('/api/media', c => c.text('list'))
  .get('/api/stacks', c => c.text('stacks'));

// ✅ ok
const media = new Hono()
  .post('/', c => c.text('uploaded'))
  .get('/', c => c.text('list'));

const stacks = new Hono()
  .get('/', c => c.text('stacks'));

const app = new Hono()
  .use(async (_c, next) => next())
  .route('/api/media', media)
  .route('/api/stacks', stacks);

export default app;
