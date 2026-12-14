// Checks that a branch name follows: type/AA-123-short-name
// Used by the Husky pre-push hook and by CI, so both use the same rule.
//
// Usage: node scripts/check-branch-name.mjs [branch]
// Without an argument it checks the current branch.
import { execSync } from 'node:child_process'

// Same types as Conventional Commits, so branch and commit match:
// feat/AA-31-blog-list -> feat(AA-31): add blog list page
const TYPES = [
  'feat',
  'fix',
  'chore',
  'docs',
  'style',
  'refactor',
  'perf',
  'test',
  'build',
  'ci',
  'revert',
]
const PATTERN = new RegExp(`^(${TYPES.join('|')})/AA-[0-9]+-[a-z0-9]+(-[a-z0-9]+)*$`)

// Branches that don't belong to a Jira ticket.
// main is protected on GitHub; dependabot/* is created by GitHub's update bot.
const EXCEPTIONS = [/^main$/, /^dependabot\//]

const branch =
  process.argv[2] || execSync('git rev-parse --abbrev-ref HEAD', { encoding: 'utf8' }).trim()

if (EXCEPTIONS.some((exception) => exception.test(branch)) || PATTERN.test(branch)) {
  console.log(`✔ Branch name "${branch}" is valid.`)
  process.exit(0)
}

console.error(`✖ Invalid branch name: "${branch}"

  Expected:  type/AA-<number>-short-name
  Types:     ${TYPES.join(', ')}
  Rules:     lowercase, words joined with "-", no spaces or "_"

  Examples:  feat/AA-31-blog-list
             fix/AA-58-contact-form-validation
             chore/AA-22-husky-commitlint

  Rename the current branch:  git branch -m feat/AA-<number>-short-name`)
process.exit(1)
