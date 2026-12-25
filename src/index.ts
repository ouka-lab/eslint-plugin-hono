import type { ESLint, Linter } from 'eslint';
import { version } from '../package.json';
import { routeGrouping } from './rules/route-grouping';
import { preferHttpException } from './rules/prefer-http-exception';
import { paramNameMismatch } from './rules/param-name-mismatch';
import { noMultipleNext } from './rules/no-multiple-next';
import { noUnusedContextResponse } from './rules/no-unused-context-response';
import { noProcessEnv } from './rules/no-process-env';
import { globalMiddlewarePlacement } from './rules/global-middleware-placement';
import { noDuplicatePathParams } from './rules/no-duplicate-path-params';
import { noDuplicateRoutes } from './rules/no-duplicate-routes';
import { noCommentedOutRoute } from './rules/no-commented-out-route';
import { maxReturn } from './rules/max-return';
import { validRoutePath } from './rules/valid-route-path';
import { maxPathNameLength } from './rules/max-path-name-length';
import { basepathVariableName } from './rules/basepath-variable-name';
import { honoInstanceName } from './rules/hono-instance-name';
import { maxChain } from './rules/max-chain';
import { maxLinesInHandler } from './rules/max-lines-in-handler';

const rules = {
  'route-grouping': routeGrouping,
  'prefer-http-exception': preferHttpException,
  'param-name-mismatch': paramNameMismatch,
  'no-multiple-next': noMultipleNext,
  'no-unused-context-response': noUnusedContextResponse,
  'no-process-env': noProcessEnv,
  'global-middleware-placement': globalMiddlewarePlacement,
  'no-duplicate-path-params': noDuplicatePathParams,
  'no-duplicate-routes': noDuplicateRoutes,
  'no-commented-out-route': noCommentedOutRoute,
  'max-return': maxReturn,
  'valid-route-path': validRoutePath,
  'max-path-name-length': maxPathNameLength,
  'basepath-variable-name': basepathVariableName,
  'hono-instance-name': honoInstanceName,
  'max-chain': maxChain,
  'max-lines-in-handler': maxLinesInHandler,
};

const withPrefix = <R extends Linter.RulesRecord>(rules: R) =>
  Object.keys(rules).reduce((acc, ruleName) => {
    return {
      ...acc,
      [`hono/${ruleName}`]: rules[ruleName],
    };
  }, {}) as {
    [K in keyof R as `hono/${Extract<K, string>}`]: R[K];
  };

/**
 * Rules that catch real bugs and are safe to enable in any Hono project.
 * Stylistic and runtime-specific rules are intentionally left out — see `all`.
 */
const recommendedRules = {
  'param-name-mismatch': 'error',
  'no-duplicate-path-params': 'error',
  'no-duplicate-routes': 'error',
  'no-multiple-next': 'error',
  'no-unused-context-response': 'error',
  'prefer-http-exception': 'warn',
  'no-commented-out-route': 'warn',
  'max-path-name-length': 'warn',
} as const satisfies Linter.RulesRecord;

const allRules = {
  'route-grouping': 'warn',
  'prefer-http-exception': 'warn',
  'param-name-mismatch': 'error',
  'no-multiple-next': 'error',
  'no-unused-context-response': 'error',
  'no-process-env': 'warn',
  'global-middleware-placement': 'warn',
  'no-duplicate-path-params': 'error',
  'no-duplicate-routes': 'error',
  'no-commented-out-route': 'warn',
  'max-return': 'warn',
  'valid-route-path': 'warn',
  'max-path-name-length': 'warn',
  'basepath-variable-name': 'warn',
  'hono-instance-name': 'warn',
  'max-chain': 'warn',
  'max-lines-in-handler': 'warn',
} as const satisfies Linter.RulesRecord;

const plugin = {
  meta: {
    name: 'eslint-plugin-hono',
    version,
  },
  rules,
  configs: {} as {
    recommended: Linter.Config;
    all: Linter.Config;
  },
};

Object.assign(plugin.configs, {
  recommended: {
    name: 'hono/recommended',
    plugins: {
      get hono(): ESLint.Plugin {
        return plugin as unknown as ESLint.Plugin;
      },
    },
    rules: withPrefix(recommendedRules),
  },
  all: {
    name: 'hono/all',
    plugins: {
      get hono(): ESLint.Plugin {
        return plugin as unknown as ESLint.Plugin;
      },
    },
    rules: withPrefix(allRules),
  },
});

export default plugin;
