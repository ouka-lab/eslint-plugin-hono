# hono/max-chain

Enforce a maximum number of chained method calls on a single Hono instance.

⚙️ Enabled in the `all` config only (⚠️ `warn`).

A single `new Hono().use(…).post(…).get(…)…` chain that keeps growing ends up holding every middleware and every route of the application in one expression: the order of `use()` calls relative to routes is easy to get wrong, handlers lose their surrounding context, and a one-line change shows up as a diff of the whole chain. Hono is designed to be split instead — group routes under a shared path with `basePath()` or `route()`, and let each instance carry only the methods for its own path. This is a structure guideline rather than a bug, so the rule is only in `all`.

Every call that returns the instance counts toward the limit: `use`, `get`, `post`, `put`, `delete`, `options`, `patch`, `query`, `all`, `on`, `route`, `mount`, `onError`, and `notFound`. A chain is counted when it starts at `new Hono()` or at a `const` variable initialized with `new Hono()` in the same file, including through `as`, `satisfies`, and `!`. Chains on other objects (`list.map(…).filter(…)`) are ignored. Chains inside handlers are counted separately, and a chain is reported once, at the first call over the limit. `basePath()` returns a new instance, so it starts a fresh count: `new Hono().basePath('/api')` followed by nine `.get()` calls is reported, and calls before `basePath()` are not added to it. Instances mounted with `route()` are separate chains.

See also the Hono docs on [`basePath()`](https://hono.dev/docs/helpers/route#basepath) and grouping with `route()`.

## Options

```json
{
  "hono/max-chain": ["warn", {
    "max": 8
  }]
}
```

`max`: (integer ≥ 1, optional) The maximum number of chained method calls on one Hono instance. Defaults to `8`.

## Examples

**Incorrect**

```typescript
// With the default { max: 8 }: 9 chained calls
export const app = new Hono()
  .use(accessLog)
  .use(csrf)
  .get('/news/:feed', newsHandler)
  .get('/feed/:file', feedHandler)
  .get('/media/:file', mediaHandler)
  .use(requireAuth)
  .post('/api/media', uploadHandler)
  .get('/api/media', listHandler)
  .get('/api/stacks', stacksHandler);
```

**Correct**

```typescript
// One instance per path, each with only its own methods
const media = new Hono()
  .post('/', uploadHandler)
  .get('/', listHandler);

const stacks = new Hono()
  .get('/', stacksHandler);

export const app = new Hono()
  .use(accessLog)
  .use(csrf)
  .route('/api/media', media)
  .route('/api/stacks', stacks);
```

---

[← Back to all rules](../../README.md#rules)
