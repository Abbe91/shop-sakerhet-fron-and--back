import { defineConfig } from 'vitest/config';
import path from 'path';

export default defineConfig({
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
      'server-only': path.resolve(__dirname, 'src/test/mocks/server-only.ts'),
    },
  },
  test: {
    environment: 'node',
    setupFiles: ['src/test/setup-env.ts'],
    include: ['src/**/__tests__/**/*.test.ts', 'src/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      // The mission requires 100 % coverage on price calculation, VAT and the order
      // state machine. Scope the strict threshold to that pure-logic core.
      include: [
        'src/lib/pricing/calculate.ts',
        'src/lib/pricing/coefficients.ts',
        'src/lib/pricing/schema.ts',
        'src/lib/orders/stateMachine.ts',
        'src/lib/orders/totals.ts',
        'src/lib/configurator/rules.ts',
        'src/lib/money.ts',
      ],
      thresholds: {
        lines: 100,
        functions: 100,
        branches: 100,
        statements: 100,
      },
    },
  },
});
