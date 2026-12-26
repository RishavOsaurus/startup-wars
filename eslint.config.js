import js from '@eslint/js';
import ts from 'typescript-eslint';
export default ts.config({ ignores: ['dist', 'node_modules', 'docs/results'] }, js.configs.recommended, ...ts.configs.recommended,
  { rules: { '@typescript-eslint/no-unused-vars': ['error', { varsIgnorePattern: '^_', argsIgnorePattern: '^_' }], 'no-control-regex': 'off' } },
  { files: ['web/**', 'scripts/**'], languageOptions: { globals: { document: 'readonly', location: 'readonly', fetch: 'readonly', EventSource: 'readonly', addEventListener: 'readonly', scrollTo: 'readonly', scrollY: 'readonly', innerWidth: 'readonly', innerHeight: 'readonly', setInterval: 'readonly', console: 'readonly', process: 'readonly' } } });
