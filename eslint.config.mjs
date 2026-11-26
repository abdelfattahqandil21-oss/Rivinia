import tseslint from 'typescript-eslint';
import angular from 'angular-eslint';

const tsFiles = ['**/*.ts'];
const htmlFiles = ['**/*.html'];
const scoped = (configs, files) => configs.map((config) => ({ ...config, files }));

export default [
  {
    ignores: [
      '**/node_modules/**',
      '**/dist/**',
      '**/.angular/**',
      '**/coverage/**',
      '**/test-results/**',
      '**/playwright-report/**',
      '**/*.d.ts',
    ],
  },
  ...scoped(tseslint.configs.strictTypeChecked, tsFiles),
  ...scoped(angular.configs.tsRecommended, tsFiles),
  {
    files: tsFiles,
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    processor: angular.processInlineTemplates,
    linterOptions: { noInlineConfig: true, reportUnusedDisableDirectives: 'error' },
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-floating-promises': ['error', { ignoreVoid: false }],
      '@typescript-eslint/no-misused-promises': 'error',
      '@typescript-eslint/no-non-null-assertion': 'error',
      '@typescript-eslint/ban-ts-comment': [
        'error',
        {
          'ts-ignore': true,
          'ts-nocheck': true,
          'ts-expect-error': 'allow-with-description',
          minimumDescriptionLength: 20,
        },
      ],
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: [
                '@angular/cdk',
                '@angular/cdk/**',
                '@angular/material',
                '@angular/material/**',
              ],
              message: 'External component and overlay behavior is not admitted.',
            },
          ],
        },
      ],
      'no-console': 'error',
    },
  },
  ...scoped(angular.configs.templateRecommended, htmlFiles),
  ...scoped(angular.configs.templateAccessibility, htmlFiles),
  {
    files: htmlFiles,
    linterOptions: { noInlineConfig: true, reportUnusedDisableDirectives: 'error' },
  },
];
