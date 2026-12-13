# GitHub repository setup (one time)

Step by step for `KaykyDeSouzaDias/agiorgios-ade`. GitHub moves menu items around from time to time;
if a name below is slightly different, look for the same idea. Do these **before** the first push of
real code, and do the verification at the end.

## 0. Account

1. Turn on **two-factor authentication** (Profile → Settings → Password and authentication). Prefer a
   passkey or an authenticator app over SMS.
2. Keep your own `gh` token scoped to what you need (`gh auth status`).

## 1. General settings

Repository → **Settings → General**.

- **Features**: turn off Wikis and Projects if you will not use them. Turn on **Issues**. Turn on
  **Discussions** if you want questions kept out of the issue list.
- **Pull Requests**: allow **Squash merging** only (untick merge commits and rebase merging). Set the
  default commit message to "Pull request title". Turn on **Automatically delete head branches**.
  Turn on **Always suggest updating pull request branches**.
- **About** (gear icon on the repo home): description, topics (`tauri`, `terminal`, `git-worktree`,
  `claude-code`, `react`, `rust`, `local-first`), and untick "Releases/Packages/Deployments" you do not use.

## 2. Branch ruleset for `main`

**Settings → Rules → Rulesets → New ruleset → New branch ruleset.**

- **Ruleset name**: `protect-main`. **Enforcement status**: **Active**.
- **Bypass list**: add **Repository admin** and set it to **For pull requests only**. This lets you
  merge your own PRs (you cannot approve your own PR, so "1 required approval" would block you) but
  still forces you through a PR. Do not give anyone bypass "always".
- **Target branches**: Add target → **Include default branch**.
- **Rules** — tick:
  - Restrict deletions
  - Require linear history
  - Require a pull request before merging, with: **Required approvals: 1**, **Dismiss stale pull
    request approvals when new commits are pushed**, **Require review from Code Owners**, **Require
    conversation resolution before merging**, and allowed merge methods **Squash** only.
  - Block force pushes
- **Require status checks to pass**, with the check `local-gates` (and **Require branches to be up
  to date before merging**). There is no CI by design ([ADR 0006](adr/0006-local-quality-gates.md)):
  the status is published by you with `pnpm gates:approve <n>`. GitHub only offers a check in this
  list after it has been published once, so finish step 8a below first and come back to add it.
- Click **Create**.

## 3. Protect release tags

**Settings → Rules → Rulesets → New ruleset → New tag ruleset.**

- Name `protect-release-tags`, Active, target pattern `v*`.
- Tick **Restrict creations**, **Restrict updates** and **Restrict deletions**; add yourself
  (Repository admin) to the bypass list so you can create release tags.

## 4. Actions

**Settings → Actions → General.**

- **Actions permissions**: allow actions, but only the ones the release workflow uses ("Allow
  select actions": `actions/*` and `pnpm/action-setup`, with SHA pinning required). Set "Fork pull
  request workflows from outside collaborators" to **Require approval for all outside
  collaborators** and workflow permissions to **Read repository contents** (the release workflow
  asks for `contents: write` itself).
- **Secrets**: `TAURI_SIGNING_PRIVATE_KEY` and `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` (see
  [releasing.md](releasing.md)). Do not create them as organization or environment-less secrets
  shared with other repositories.

## 5. Code security

**Settings → Advanced Security** (or "Code security and analysis").

- Turn on: **Private vulnerability reporting** (the link in `SECURITY.md` depends on it),
  **Dependency graph**, **Dependabot alerts**, **Dependabot security updates**,
  **Secret scanning**, and **Push protection** (blocks pushes containing known secret formats).
- Dependabot version updates are configured in `.github/dependabot.yml`; they start working once it
  is on `main`.
- CodeQL "default setup" uses Actions minutes and the only workflow is the release one; skip it for now.

## 6. Access

**Settings → Collaborators and teams.** Keep the list to yourself for now. When you trust someone,
give **Triage** (manage issues) before **Write**. Never give **Admin**.

**Settings → Moderation options** (optional): enable "Limit to prior contributors" temporarily if
the repo gets noisy.

## 7. Labels

**Issues → Labels.** Keep the defaults and add: `needs-triage`, `post-mvp`, `ready-for-agent`,
`ready-for-human`, `wontfix`, plus the commit types you use as labels (`feat`, `fix`, `docs`,
`chore`, `refactor`, `perf`, `test`, `ci`, `build`, `style`). Labels `good first issue` and
`help wanted` already exist.

## 8. Verify (do not skip)

1. Push the setup branch and open a PR from it. Check that **Merge pull request** offers squash only
   and that you need to use the bypass to merge (or someone else's approval).
2. Try to push straight to `main`: `git push origin HEAD:main` must be **rejected**.
3. Try `git push --force origin HEAD:main`: must be rejected.
4. Create a test branch, delete it from the PR page after merging: it should be deleted automatically.
5. In a private window (not logged in), open the repo and the **Security** tab: "Report a
   vulnerability" must be available.

### 8a. Publish the first `local-gates` status

So that GitHub knows the check name, publish one on any commit of a test PR, then go back to the
ruleset (step 2) and add `local-gates` under **Require status checks to pass**:

```bash
gh pr checkout <number>
pnpm gates:approve <number>
```

## 9. When you get the first outside PR

```bash
gh pr checkout <number>
pnpm install
pnpm gates:approve <number>   # runs the full gates on the PR head and, if green, publishes `local-gates`
```

Read the diff **before** approving: the status says the gates passed, not that the change is safe.
If the contributor pushes another commit, the status is dropped and you run it again.

Then read the diff, especially `src-tauri/`, `scripts/gates/`, `.github/`, `.husky/`, `.claude/`
and any change to dependencies or lockfiles. A PR that edits `scripts/gates/policy.ts` to loosen a
limit, or `.husky/`/`.claude/` hooks, deserves extra suspicion: those files decide what you trust.
