import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
    env: {
      DATABASE_URL: 'mysql://root:root@127.0.0.1:3306/wms_test',
      JWT_SECRET: 'test-secret-at-least-16-chars',
    },
  },
});
