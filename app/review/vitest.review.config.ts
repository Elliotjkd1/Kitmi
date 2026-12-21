// Separate config so `npm test` never runs the live (account-using) design round.
import { defineConfig } from 'vitest/config';
export default defineConfig({ test: { include: ['review/**/*.review.ts'], testTimeout: 3_000_000 } });
