import js from '@eslint/js';

const globals = Object.fromEntries([
  'window', 'document', 'localStorage', 'Worker', 'crypto', 'setTimeout',
  'clearTimeout', 'self', 'console', 'URL', 'process', 'getComputedStyle',
  'Storage', 'DOMException', 'structuredClone',
].map((name) => [name, 'readonly']));

export default [
  { ignores: ['dist/**', 'node_modules/**', '.tools/**', '.browsers/**', 'test-results/**', 'playwright-report/**'] },
  js.configs.recommended,
  { languageOptions: { ecmaVersion: 'latest', sourceType: 'module', globals } },
];
