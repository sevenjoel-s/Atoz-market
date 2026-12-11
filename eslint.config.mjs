import firebaseRulesPlugin from '@firebase/eslint-plugin-security-rules';

export default [
  {
    ignores: [
      'dist/**/*',
      'dev-dist/**/*',
      'node_modules/**/*',
      'storage/**/*',
      'data/**/*',
      '**/*.ts',
      '**/*.tsx',
    ],
  },
  firebaseRulesPlugin.configs['flat/recommended'],
];
