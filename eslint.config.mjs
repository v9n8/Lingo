import js from '@eslint/js'
import ts from 'typescript-eslint'
import vue from 'eslint-plugin-vue'
import vueTs from '@vue/eslint-config-typescript'

export default ts.config(
  // CJS build-tooling config (module.exports) — not app code, skip type-aware lint.
  { ignores: ['out/**', 'dist/**', 'node_modules/**', 'tailwind.config.js', 'postcss.config.js'] },
  js.configs.recommended,
  ...ts.configs.recommended,
  ...vue.configs['flat/recommended'],
  ...vueTs(),
  {
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      'vue/multi-word-component-names': 'off',
    },
  },
)
