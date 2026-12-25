# hono/max-lines-in-handler

Enforce a maximum number of lines in a single route handler.

⚙️ Enabled in the `all` config only (⚠️ `warn`).

A handler that runs to dozens of lines is usually doing validation, lookup, logging and response formatting in one place. It is hard to read in a long method chain, hard to test, and tends to keep growing. Moving the work into named helper functions or middleware keeps each route readable at a glance. This is a size guideline rather than a bug, so the rule is only in `all`.

The rule checks handlers passed to `get`, `post`, `put`, `patch`, `delete`, `options`, `all`, and `on` (including chained calls such as `.get('/a', h).post(h)`):

- Inline functions: `app.get('/', (c) => { … })`.
- Handlers passed by name, when they are defined in the same file as `function handler(c) { … }` or `const handler = (c) => { … }`. A handler used by several routes is reported once. Handlers bound with `let` / `var` (which may be reassigned) and imported handlers are not followed.
- Handlers wrapped by a helper: `defineHandler((c) => { … })` and the curried `defineHandler({ query })((c, input) => { … })`. The function arguments of the call are checked; options objects and the factory's own arguments are not. Note that any function passed to a call in handler position is looked at, so a long `validator('json', (value, c) => { … })` callback is checked too.

Calls are recognized by Hono's signatures rather than by the method name alone, so event listeners such as `emitter.on('data', cb)` are not treated as routes.

The lines of a handler run from the first line of the function (its parameters) to its closing brace, so a curried helper's options object above the function is not counted. By default every line counts. Use `skipBlankLines` and `skipComments` to leave blank lines and comment-only lines out of the count; a line that holds code plus a trailing comment is always code.

Inspired by ESLint's [`max-lines-per-function`](https://eslint.org/docs/latest/rules/max-lines-per-function), restricted to Hono route handlers.

## Options

```json
{
  "hono/max-lines-in-handler": ["warn", {
    "max": 40,
    "skipBlankLines": true,
    "skipComments": true
  }]
}
```

- `max`: (integer ≥ 1, optional) The maximum number of lines allowed in one route handler. Defaults to `40`.
- `skipBlankLines`: (boolean, optional) Do not count blank lines. Defaults to `false`.
- `skipComments`: (boolean, optional) Do not count lines that contain only comments. Defaults to `false`.

## Examples

**Incorrect**

```typescript
// With { max: 5 }: the handler is 8 lines long
app.post('/orders', async (c) => {
  const body = await c.req.json();
  if (!body.items?.length) return c.json({ error: 'empty order' }, 400);
  const total = body.items.reduce((sum, item) => sum + item.price * item.qty, 0);
  const order = await db.insert({ ...body, total });
  logger.info({ event: 'order.created', id: order.id });
  return c.json(order, 201);
});
```

**Correct**

```typescript
// The work lives in a helper; the route stays short
app.post('/orders', async (c) => {
  const order = await createOrder(await c.req.json());
  return c.json(order, 201);
});
```

```typescript
// With { max: 5, skipBlankLines: true, skipComments: true }
app.get('/', (c) => {
  // Greeting

  const name = c.req.query('name') ?? 'world';

  return c.text(`Hello ${name}`);
});
```

---

[← Back to all rules](../../README.md#rules)
