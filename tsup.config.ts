import { defineConfig } from 'tsup';

export default defineConfig({
  entry: {
    index: 'src/index.ts',
    'theme/index': 'src/theme/index.ts',
    'sync/index': 'src/sync/index.ts',
  },
  format: ['esm', 'cjs'],
  dts: true,
  target: 'node18',
  sourcemap: true,
  clean: true,
  external: ['react', 'ink'],
});
