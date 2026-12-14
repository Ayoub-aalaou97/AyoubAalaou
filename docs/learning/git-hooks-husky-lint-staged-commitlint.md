# Git hooks: Husky, lint-staged and commitlint

Learning notes for Jira task **AA-22** (code quality tooling).

**Goal:** bad code and bad commit messages are stopped _on my PC_, before they ever reach GitHub.

---

## 1. The big picture

When I type `git commit`, this happens:

```
git commit -m "feat(AA-31): add blog list"
        │
        ▼
┌───────────────────────────┐
│ 1. pre-commit hook        │  .husky/pre-commit
│    npx lint-staged        │
│      ├─ ESLint --fix      │  on staged .ts/.tsx/.js/.mjs files
│      └─ Prettier --write  │  on staged code + json/md/css/yml
└───────────┬───────────────┘
            │ fails? → commit is cancelled, nothing is saved
            ▼
┌───────────────────────────┐
│ 2. commit-msg hook        │  .husky/commit-msg
│    npx commitlint         │  checks "feat(AA-31): add blog list"
└───────────┬───────────────┘
            │ fails? → commit is cancelled, nothing is saved
            ▼
        ✅ commit is created
```

The three tools do different jobs:

| Tool                                | Job                                                     | Without it                                        |
| ----------------------------------- | ------------------------------------------------------- | ------------------------------------------------- |
| **Husky**                           | Installs the git hooks and shares them through the repo | Hooks live in `.git/hooks`, nobody else gets them |
| **lint-staged**                     | Runs ESLint + Prettier **only on staged files**         | Linting the whole project on every commit = slow  |
| **commitlint**                      | Checks the commit message format (Conventional Commits) | History full of "fix", "wip", "asdf"              |
| **@commitlint/config-conventional** | The ready-made rule set for commitlint                  | I would have to write every rule myself           |

---

## 2. What is a git hook?

A **hook** is a script that git runs automatically at a certain moment. Git has many; the ones I use:

| Hook         | When it runs                           | Exit code ≠ 0 means |
| ------------ | -------------------------------------- | ------------------- |
| `pre-commit` | After `git commit`, before the message | Commit is cancelled |
| `commit-msg` | After the message is written           | Commit is cancelled |
| `pre-push`   | Before `git push` (not used yet)       | Push is cancelled   |

**The rule:** a script that ends with exit code `0` = OK, anything else = stop.

**The problem:** git looks for hooks in `.git/hooks/`, and the `.git` folder is **never committed**. So hooks you put there exist only on your machine.

**Husky's fix:** keep the hooks in a normal folder `.husky/` (committed), and tell git to look there:

```bash
git config core.hooksPath     # → .husky/_
```

`.husky/_/` holds small helper files Husky generates (they call my scripts in `.husky/`). Husky also puts a `.gitignore` in `_/`, so that folder is not committed and is rebuilt on every `npm install`.

---

## 3. Husky

### Install + init

```bash
npm install --save-dev husky
npx husky init
```

`husky init` did three things:

1. Added this script to `package.json`:

   ```json
   "scripts": { "prepare": "husky" }
   ```

   `prepare` is a special npm script: npm runs it **automatically after `npm install`**. So when someone clones the repo and runs `npm install`, the hooks are set up for them too. No manual step.

2. Created `.husky/pre-commit` (with `npm test` inside, which I replaced).
3. Ran `git config core.hooksPath .husky/_`.

### My hook files

`.husky/pre-commit`:

```sh
npx lint-staged
```

`.husky/commit-msg`:

```sh
npx --no -- commitlint --edit "$1"
```

| Part     | Meaning                                                                               |
| -------- | ------------------------------------------------------------------------------------- |
| `npx`    | Run a tool from `node_modules/.bin`                                                   |
| `--no`   | Never download the tool from the internet; use only the installed version             |
| `--`     | Everything after this goes to commitlint, not to npx                                  |
| `--edit` | Read the message from a file                                                          |
| `"$1"`   | The first argument git gives the hook: the path to `.git/COMMIT_EDITMSG` (my message) |

> Hook files are shell scripts. Git for Windows runs them with its own `sh`, so they work on Windows, macOS and Linux.

---

## 4. lint-staged

### Why only staged files?

"Staged" = the files I added with `git add`. Those are exactly the files that go into the commit. Linting only them keeps the hook fast (1–2 s instead of linting the whole project).

### My config: `lint-staged.config.mjs`

```js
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
```

How to read it:

- **Key** = a glob pattern for file names. **Value** = a command, or a list of commands run in order.
- lint-staged **adds the file names to the end** of each command. If I stage `src/app/page.tsx`, it runs:

  ```bash
  eslint --fix --max-warnings=0 --no-warn-ignored src/app/page.tsx
  prettier --write src/app/page.tsx
  ```

- After the commands, lint-staged **re-stages the changed files**, so the fixed version is what gets committed.
- If a command fails, lint-staged **restores my files** as they were and the commit stops. I lose nothing.

The flags:

| Flag                | Why                                                                                                                            |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `--fix`             | ESLint repairs what it can (e.g. `let` → `const`)                                                                              |
| `--max-warnings=0`  | Warnings block the commit too, not only errors. Keeps the code base at 0 warnings                                              |
| `--no-warn-ignored` | If a file ESLint ignores (e.g. `next-env.d.ts`) is staged, ESLint would print a warning → blocked commit. This flag stops that |
| `prettier --write`  | Reformats the file in place                                                                                                    |

**Order matters:** ESLint first (it may change code), Prettier last (it formats the final result). `eslint-config-prettier` in `eslint.config.mjs` turns off ESLint's style rules so the two tools never fight.

### Gotcha I hit: anonymous default export

`export default { ... }` triggers the ESLint rule `import/no-anonymous-default-export` (a **warning** in `eslint-config-next`). With `--max-warnings=0`, the config file **could not commit itself**. Fix: give it a name.

```js
// ❌ warning → blocked
export default { '*.ts': 'eslint' }

// ✅
const config = { '*.ts': 'eslint' }
export default config
```

### Example (tested)

Messy file `src/hooks-demo.ts`, staged:

```ts
const unused = 1
export const greet = (name: string) => {
  return 'Hi ' + name
}
```

`git commit` → **blocked**:

```
src/hooks-demo.ts
  1:7  warning  'unused' is assigned a value but never used  @typescript-eslint/no-unused-vars

✖ 1 problem (0 errors, 1 warning)
ESLint found too many warnings (maximum: 0).
```

After I delete the `unused` line and commit again → ESLint passes, Prettier rewrites the file, and this is what gets committed:

```ts
export const greet = (name: string) => {
  return 'Hi ' + name
}
```

(space after `:`, spaces around `=>`, single quotes, no semicolons; all from `.prettierrc.json`)

---

## 5. Conventional Commits

### The format

```
type(scope): subject
                                     ← empty line
optional body: WHY I made the change
                                     ← empty line
optional footer: BREAKING CHANGE: ... / Refs: AA-31
```

```
feat(AA-31): add blog post list page
│    │       └─ subject: what the commit does
│    └─ scope: which part. I use the Jira key → Jira links the commit to the issue
└─ type: what kind of change
```

### Types

| Type       | Use for                                 | Example                                               |
| ---------- | --------------------------------------- | ----------------------------------------------------- |
| `feat`     | A new feature for the user              | `feat(AA-31): add blog post list page`                |
| `fix`      | A bug fix                               | `fix(AA-40): stop dark mode flicker on load`          |
| `docs`     | Documentation only                      | `docs(AA-15): add use case diagram`                   |
| `style`    | Formatting only, no code change         | `style: format files with prettier`                   |
| `refactor` | Code change, no new feature, no bug fix | `refactor(AA-33): move post queries into repository`  |
| `perf`     | Faster code                             | `perf(AA-52): cache tag list with revalidateTag`      |
| `test`     | Add or fix tests                        | `test(AA-35): add unit tests for slugify`             |
| `build`    | Build system or dependencies            | `build: upgrade next to 16.6`                         |
| `ci`       | CI pipeline (GitHub Actions)            | `ci(AA-24): add lint and typecheck workflow`          |
| `chore`    | Other maintenance (tooling, config)     | `chore(AA-22): add husky, lint-staged and commitlint` |
| `revert`   | Undo an earlier commit                  | `revert: feat(AA-31): add blog post list page`        |

`feat` and `fix` matter most: release tools read them to decide the next version (`fix` → 1.0.**1**, `feat` → 1.**1**.0, `BREAKING CHANGE` → **2**.0.0) and to write a CHANGELOG automatically.

### Subject rules

- Imperative mood, like a command: **"add"**, not "added" / "adds". Test: _"If applied, this commit will … add blog post list page"_.
- Start lower-case: `add`, not `Add`.
- No full stop at the end.
- Whole first line ≤ 100 characters.

### Body example (when the WHY is not obvious)

```
fix(AA-44): check admin role inside every server action

Middleware alone can be bypassed (CVE-2025-29927), so each
server action now calls requireAdmin() before touching the DB.
```

---

## 6. commitlint

### My config: `commitlint.config.mjs`

```js
const config = {
  extends: ['@commitlint/config-conventional'],
  rules: {
    // [level, when, value]   level: 0 = off, 1 = warning, 2 = error
    'scope-empty': [1, 'never'],
  },
}

export default config
```

### How a rule is written

```
'scope-empty': [1, 'never']
 └── rule      │   └── "never" = the scope must never be empty
               └── 1 = warning (shown, but commit still works)

'header-max-length': [2, 'always', 100]
                      │   │         └── value
                      │   └── "always" = the header must always be ≤ 100
                      └── 2 = error (commit blocked)
```

The rules I get from `config-conventional` (most important):

| Rule                 | Setting                                   | Meaning                              |
| -------------------- | ----------------------------------------- | ------------------------------------ |
| `type-empty`         | error, never                              | Type is required                     |
| `type-enum`          | error, always, [feat, fix, …]             | Type must be one from the list above |
| `type-case`          | error, always, lower-case                 | `feat`, not `Feat`                   |
| `subject-empty`      | error, never                              | Subject is required                  |
| `subject-case`       | error, never, sentence/start/pascal/upper | `add x`, not `Add x` / `ADD X`       |
| `subject-full-stop`  | error, never, `.`                         | No `.` at the end                    |
| `header-max-length`  | error, always, 100                        | First line ≤ 100 chars               |
| `body-leading-blank` | warning, always                           | Empty line between header and body   |

My own addition: `scope-empty` as a **warning**, to remind me to add the Jira key. Change `1` → `2` to make it required.

### Examples (all tested)

Test any message without committing:

```bash
echo "your message here" | npx commitlint
```

| Message                                               | Result     | Why                                        |
| ----------------------------------------------------- | ---------- | ------------------------------------------ |
| `fixed stuff`                                         | ❌ blocked | `type-empty`, `subject-empty` (no `type:`) |
| `Added stuff.`                                        | ❌ blocked | no type + `subject-full-stop`              |
| `docs: Add Usecase diagram`                           | ❌ blocked | `subject-case` (capital A)                 |
| `chore: update deps`                                  | ⚠️ passes  | warning `scope-empty`, no Jira key         |
| `chore(AA-22): add husky, lint-staged and commitlint` | ✅ passes  | no output = OK                             |

Real output of a blocked message:

```
⧗   input: docs: Add Usecase diagram
✖   subject must not be sentence-case [subject-case]
⚠   scope may not be empty [scope-empty]

✖   found 1 problems, 1 warnings
```

My old commits like `docs: Add Usecase diagramm AA-15` or `Setup Next.js` would be blocked now. Correct versions:

```
docs(AA-15): add use case diagram
chore(AA-22): set up next.js project
```

---

## 7. Line endings (LF vs CRLF): why `.gitattributes`

- Windows ends lines with `\r\n` (**CRLF**), Linux/macOS with `\n` (**LF**).
- Hook files are shell scripts. With CRLF, `sh` reads `npx lint-staged\r` and fails with `lint-staged\r: not found`.
- Git for Windows often has `core.autocrlf=true`, which converts files to CRLF on checkout, so the hooks could break on another Windows PC even if they are fine on mine.

Fix: `.gitattributes` in the repo root:

```gitattributes
* text=auto eol=lf
```

= "git, detect text files yourself (`text=auto`) and always use LF for them (`eol=lf`)". Binary files (images) are left alone. This matches `.editorconfig` (`end_of_line = lf`) and Prettier (default `endOfLine: "lf"`).

`.editorconfig` and `.prettierignore` had been committed with CRLF, so they were converted to LF in this change. Only the line endings changed. Check:

```bash
git ls-files --eol          # i/lf = stored as LF, i/crlf = stored as CRLF
git diff --ignore-cr-at-eol -- .editorconfig   # empty → only line endings changed
```

---

## 8. Things to know

**Skipping hooks.** `git commit --no-verify` (or `-n`) skips `pre-commit` and `commit-msg`. OK in an emergency, never as a habit.

**Hooks are not security.** They run on my PC and can be skipped. The real gate is **CI** (GitHub Actions, the CI task in Sprint 2): it runs `lint`, `typecheck`, and tests on every PR, and branch protection blocks merging if CI fails. Hooks = fast feedback, CI = enforcement.

**Why no type-check in the hook?** `tsc` checks the whole project, not single files, so it is slow and does not fit lint-staged. It runs in CI instead.

**VS Code and other git GUIs** run the hooks too. If a commit "does nothing" in the GUI, open the Git output panel to see the ESLint/commitlint error.

**Fix the last commit message** (only if not pushed yet):

```bash
git commit --amend -m "feat(AA-31): add blog post list page"
```

### Troubleshooting

| Problem                                       | Cause / Fix                                                                            |
| --------------------------------------------- | -------------------------------------------------------------------------------------- |
| Hooks don't run at all                        | `git config core.hooksPath` must print `.husky/_`. Run `npm install` (runs `prepare`)  |
| `npx: command not found` inside the hook      | Node is not on PATH for the terminal/GUI running git. Restart it after installing Node |
| `\r: not found`                               | Hook file has CRLF. Convert to LF, check `.gitattributes`                              |
| `lint-staged could not find any staged files` | Nothing was `git add`-ed. Not an error (exit 0)                                        |
| Commit blocked by a warning                   | That's `--max-warnings=0`. Fix the warning, don't remove the flag                      |

---

## 9. Cheat sheet

```bash
# test a message
echo "feat(AA-31): add blog list" | npx commitlint

# run lint-staged by hand on what is staged now
npx lint-staged

# lint / format the whole project
npm run lint
npm run format
npm run format:check

# is Husky active?
git config core.hooksPath     # → .husky/_
```

### Files added in AA-22

| File                     | Purpose                                  |
| ------------------------ | ---------------------------------------- |
| `.husky/pre-commit`      | Runs lint-staged before each commit      |
| `.husky/commit-msg`      | Runs commitlint on the message           |
| `lint-staged.config.mjs` | Which commands run on which staged files |
| `commitlint.config.mjs`  | Commit message rules                     |
| `.gitattributes`         | Force LF line endings                    |
| `package.json`           | `prepare` script + 4 dev dependencies    |

### Links

- Husky: https://typicode.github.io/husky/
- lint-staged: https://github.com/lint-staged/lint-staged
- commitlint: https://commitlint.js.org/
- Conventional Commits spec: https://www.conventionalcommits.org/
- Git hooks reference: https://git-scm.com/docs/githooks
