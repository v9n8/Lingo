---
description: Draft an "Addressed. <commit-url>" reply for a review comment, after a fix commit has been pushed
allowed-tools: Bash(git log:*), Bash(git remote:*), Bash(git rev-parse:*)
---

# /review-comment

Generate the reply to paste on a GitHub PR review comment thread, in the format required by [`review-process.md`](../rules/review-process.md).

## Procedure

1. Run in parallel:
   - `git remote get-url origin`
   - `git rev-parse HEAD`
   - `git log -1 --pretty=format:'%s'` (the latest commit subject — sanity check it matches the review comment)

2. Normalize the remote URL from SSH to HTTPS if needed:
   ```
   git@github.com:owner/repo.git  →  https://github.com/owner/repo
   ```

3. Output exactly this format:

   ```
   Addressed.
   https://github.com/<owner>/<repo>/commit/<sha>
   ```

4. Confirm the latest commit subject matches the comment intent. If they look unrelated, warn the user — they may have meant to commit a different change first.

## Rules

- The reply is exactly 2 lines. No extra commentary, no emoji, no "thanks for the review".
- If the user has multiple unaddressed comments → they must commit and push each fix separately; one comment = one commit.
- If `git rev-parse HEAD` is on `main` → warn; review-fix commits should be on the PR's feature branch.

## Example output

```
Addressed.
https://github.com/huan/v9n8Lingo/commit/abc1234567
```
