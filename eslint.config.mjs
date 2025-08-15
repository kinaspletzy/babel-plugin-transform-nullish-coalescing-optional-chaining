import antfu from '@antfu/eslint-config'

export default antfu({
  formatters: true,
  rules: {
    'no-case-declarations': 'off',
    'yoda': 'off',
  },
})
