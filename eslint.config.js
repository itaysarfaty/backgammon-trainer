import js from '@eslint/js';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import tseslint from 'typescript-eslint';

/** Fails the build when a layer imports from a layer that it must not know about. */
const forbidImports = (files, groups, message) => ({
  files,
  rules: {
    'no-restricted-imports': ['error', { patterns: [{ group: groups, message }] }],
  },
});

export default tseslint.config(
  { ignores: ['dist', 'engine', 'test-results', 'playwright-report'] },
  js.configs.recommended,
  {
    files: ['**/*.{ts,tsx}'],
    extends: [...tseslint.configs.strictTypeChecked],
    languageOptions: { parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname } },
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }],
    },
  },
  { files: ['src/ui/**/*.{ts,tsx}'], ...reactHooks.configs.flat.recommended },
  { files: ['**/*.{js,mjs}'], languageOptions: { globals: globals.node } },
  forbidImports(
    ['src/domain/**'],
    ['**/application/**', '**/infrastructure/**', '**/ui/**', 'react', 'react-dom', 'idb', 'zod'],
    'The domain layer depends on nothing else.',
  ),
  forbidImports(
    ['src/application/**'],
    ['**/infrastructure/**', '**/ui/**', 'react', 'react-dom', 'idb'],
    'The application layer knows infrastructure only through its ports.',
  ),
  forbidImports(
    ['src/ui/**'],
    ['**/infrastructure/**', 'idb'],
    'The UI reaches infrastructure only through the services it is given.',
  ),
);
