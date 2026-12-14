/**
 * lint-staged: runs only on files staged with `git add`.
 * Started by the Husky pre-commit hook (.husky/pre-commit).
 *
 * @type {import('lint-staged').Configuration}
 */
const config = {
  // Code: fix lint problems first, then format
  '*.{js,jsx,mjs,cjs,ts,tsx}': [
    'eslint --fix --max-warnings=0 --no-warn-ignored',
    'prettier --write',
  ],
  // Other files: format only
  '*.{json,md,css,yml,yaml}': 'prettier --write',
}

export default config
