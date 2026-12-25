// hono/max-lines-in-handler
// Limit the number of lines in a single route handler (default: 40).
// docs: https://github.com/ouka-lab/eslint-plugin-hono/blob/master/docs/rules/max-lines-in-handler.md
import { Hono } from 'hono';
import type { Context } from 'hono';

const app = new Hono();

// ❌ max-lines-in-handler: this inline handler is 41 lines long, past the default limit of 40
app.get('/report', (c) => {
  let total = 0;
  total += 1;
  total += 2;
  total += 3;
  total += 4;
  total += 5;
  total += 6;
  total += 7;
  total += 8;
  total += 9;
  total += 10;
  total += 11;
  total += 12;
  total += 13;
  total += 14;
  total += 15;
  total += 16;
  total += 17;
  total += 18;
  total += 19;
  total += 20;
  total += 21;
  total += 22;
  total += 23;
  total += 24;
  total += 25;
  total += 26;
  total += 27;
  total += 28;
  total += 29;
  total += 30;
  total += 31;
  total += 32;
  total += 33;
  total += 34;
  total += 35;
  total += 36;
  total += 37;
  return c.json({ total });
});

// ✅ ok: the work lives in a helper, so the route stays short
const sum = (n: number) => (n * (n + 1)) / 2;

app.get('/sum/:n', (c: Context) => {
  const n = Number(c.req.param('n'));
  return c.json({ total: sum(n) });
});

export default app;
