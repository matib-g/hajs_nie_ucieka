import { defineConfig } from 'vitest/config';

export default defineConfig({ test: {
    include: ['tests/**/*.test.ts'],
    // Password hashing is slow on purpose, and much slower on shared CI machines.
    testTimeout: 30_000,
  } });
