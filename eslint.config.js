// ESLint 平面配置：TS 严格 + 不与 tsc 重复的实用规则
import js from '@eslint/js';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist/', 'node_modules/'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    rules: {
      'no-console': 'warn',
      'prefer-const': 'error',
      eqeqeq: ['error', 'smart'],
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
    },
  },
  {
    // 关卡生成器是 CLI 工具，console 就是它的输出方式
    files: ['tools/**/*.ts'],
    rules: { 'no-console': 'off' },
  },
);
