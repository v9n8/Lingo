# Review Process

Reply flow is scripted by [`/review-comment`](../commands/review-comment.md).

## What to block on

Block only on **real issues**:
- **Security** — any of the 8 Electron invariants broken (`security.md`): context isolation/sandbox off, preload exposing raw `ipcRenderer`, unvalidated IPC args, secret reaching the renderer, path traversal, missing navigation/CSP guard, SSRF, dynamic code exec.
- **Correctness** — broken feature/business rule (translate flow, config loading, error mapping).
- **Data / integrity** — leaking the API key into the renderer or logs; committing the real config file.

**Don't block on style** — ESLint / Prettier handle that.

## Addressing feedback

- Address each comment, then push.
- Prefer **one commit per review comment** so the reviewer can follow what changed.
- After pushing the fix, reply on the thread with the commit link (use `/review-comment`):

  ```
  Addressed.
  https://github.com/<owner>/<repo>/commit/<sha>
  ```

- Reply is exactly 2 lines — no extra commentary, no emoji.

## Reviewer etiquette

- Be specific: point at the line, say what's wrong and why.
- Suggest a concrete fix when you can.
- Approve once blocking issues are resolved — don't gate on personal preference.

## Author responsibilities

- Keep the PR small enough to review in one sitting.
- Respond to every comment (resolve or discuss) before merge.
- Rebase onto `origin/main` if it has moved.
