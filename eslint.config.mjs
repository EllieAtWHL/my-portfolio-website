import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';
import jsxA11y from 'eslint-plugin-jsx-a11y';
import prettierConfig from 'eslint-config-prettier/flat';

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // eslint-config-next's core-web-vitals only wires up 6 jsx-a11y rules, all
  // as "warn" - this pulls in the plugin's full recommended rule set at its
  // default "error" level, so violations actually fail CI instead of being
  // silently ignorable. Only `rules` (not the whole flat config object) to
  // avoid re-registering the "jsx-a11y" plugin, which nextVitals already
  // registers under the same name - ESLint's flat config throws on that.
  { rules: jsxA11y.flatConfigs.recommended.rules },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    '.next/**',
    'out/**',
    'build/**',
    'next-env.d.ts',
    // Bobbin's Vite build output (gitignored).
    'public/bobbin/**',
    // Jest's generated coverage report (gitignored).
    'coverage/**',
  ]),
  {
    // Standalone CommonJS Node CLI scripts, run directly via `node scripts/x.js`
    // (and the CI change-detection rules, run by .github/actions/detect-code-changes).
    files: ['scripts/**/*.js', '.github/**/*.js'],
    rules: {
      '@typescript-eslint/no-require-imports': 'off',
    },
  },
  // Last, so it switches off any stylistic rule above that would fight
  // Prettier: formatting is Prettier's job (npm run format:check), not ESLint's.
  prettierConfig,
]);

export default eslintConfig;
