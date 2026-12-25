// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*', 'supabase/functions/*'],
  },
  {
    // Match shows what scoring produces, so match may import scoring but never the other way round.
    files: ['src/features/scoring/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': ['error', {
        patterns: [{ group: ['@/features/match', '@/features/match/**'], message: 'Scoring must not import match. Move what both need to scoring, src/components, src/lib or src/types.' }],
      }],
    },
  },
]);
