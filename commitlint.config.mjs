/**
 * commitlint: checks every commit message against Conventional Commits.
 * Started by the Husky commit-msg hook (.husky/commit-msg).
 *
 * Format: type(scope): subject   e.g.  feat(AA-31): add blog post list page
 *
 * @type {import('@commitlint/types').UserConfig}
 */
const config = {
  extends: ['@commitlint/config-conventional'],
  rules: {
    // [level, when, value]   level: 0 = off, 1 = warning, 2 = error
    // Warn when the Jira key scope is missing, e.g. "feat: ..." instead of "feat(AA-31): ..."
    'scope-empty': [1, 'never'],
  },
}

export default config
