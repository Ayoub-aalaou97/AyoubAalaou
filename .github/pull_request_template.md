## What and why

<!-- One or two sentences: what does this PR change, and why? -->

Jira: AA-

## How to test

<!-- Steps a reviewer can follow, e.g. "Open /en/blog, click the Next.js tag, only Next.js posts show". -->

1.

## Screenshots

<!-- UI changes only: before / after, light and dark, mobile and desktop. Delete this section otherwise. -->

## Checklist

### General

- [ ] PR title follows Conventional Commits, e.g. `feat(AA-31): add blog post list page`
- [ ] Code is self-reviewed (I read my own diff on GitHub)
- [ ] No `console.log`, commented-out code or TODOs without a Jira key

### Tests

- [ ] New logic has unit tests, or I explained below why not
- [ ] `npm run lint`, `npm run typecheck` and `npm run build` pass locally
- [ ] Tested by hand in the browser (golden path + one error case)

### Security (OWASP)

- [ ] All input from users, URLs and forms is validated with Zod on the server
- [ ] Every Server Action / route handler that changes data calls `requireAdmin()` first
- [ ] No secrets in the code or in this PR (only `.env`, never committed)
- [ ] User content is sanitized before rendering (no raw `dangerouslySetInnerHTML`)
- [ ] New dependencies are needed, maintained, and `npm audit` is clean

### Accessibility (a11y)

- [ ] Works with keyboard only (Tab, Enter, Esc), focus ring is visible
- [ ] Images have alt text, form fields have labels, icon buttons have `aria-label`
- [ ] Colour contrast meets WCAG AA (use the design tokens) in light and dark mode
- [ ] Headings are in order (one `h1`, no skipped levels)

## Notes for the reviewer

<!-- Anything unusual, trade-offs, follow-up tasks. Delete if empty. -->
