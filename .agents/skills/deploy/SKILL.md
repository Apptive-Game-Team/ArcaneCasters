---
name: deploy
description: Check manual balance changes and prepare missing database migrations. Create or reuse GitHub pull requests from dev to deploy across the ArcaneCasters monorepo root and its Git submodules, bump each versioned component once per promotion, then merge, tag, and release, and finish by publishing X and itch.io updates, submitting Google Play production releases and preparing website news for the player-facing changes. Use when the user invokes $deploy or asks to promote, merge, or deploy all eligible repository dev branches into deploy.
---

# Deploy Dev Branches

Promote `dev` to `deploy` independently in each Git repository. Versioned
components get their single version bump here, at promotion time, not in feature
pull requests. Preserve every local checkout and working tree.

## Safety Rules

- Run from ArcaneCasters monorepo root containing `.gitmodules`.
- Include root repository and every initialized submodule declared in `.gitmodules`.
- Use `origin/dev` and `origin/deploy` as source of truth after fetching.
- Never create a missing `dev` or `deploy` branch. A repository with no `deploy`
  branch yet is skipped, not treated as an error: mark it
  `skipped: missing deploy` and carry it into the final report like any other
  skip. Re-check with step 3 rather than assuming which repositories qualify;
  at the time of writing this covers the monorepo root `ArcaneCasters`,
  `ArcaneCastersInfra`, `ArcaneCastersClient`, and `theevilent` (the website
  repository).
- Preserve every shared checkout. Use a separate worktree for step 3a SQL.
  Local checkouts sit on unrelated feature branches with uncommitted work.
- The only direct write to `dev` is the version bump commit, made remotely through the
  GitHub Contents API by `scripts/bump-version.sh`. Push only the step 3a feature branch from its isolated worktree.
- Never bypass conflicts, required checks, reviews, or branch protection.
- Never delete `dev` or `deploy`.
- `dev` is both ahead of and behind `deploy` in every repository that has a
  `deploy` branch. The commits only on `deploy` are historical merge commits
  from the old `main` track; that is expected. Merge with `--merge` only, never
  squash. A squash breaks the merge base and makes every later promotion
  conflict.
- Process repositories independently. One failure must not block other eligible repositories.
- When `gh` authentication fails only inside sandbox, retry same `gh` command with escalated execution before reporting auth failure.

## Versioned Components

Only these five repositories carry a version, and only they get a bump, tag, and
release. Every other repository is promoted without any of the three.

| Path | Version file | Kind |
|---|---|---|
| `game` | `Cargo.toml` | `cargo` |
| `lobby` | `build.gradle` | `gradle` |
| `account` | `build.gradle` | `gradle` |
| `admin` | `build.gradle` | `gradle` |
| `client` | `ProjectSettings/ProjectSettings.asset` | `unity` |

`cargo`: the version is the `[workspace.package] version` line of the root
`Cargo.toml`. Every workspace crate repeats it in `Cargo.lock`, and the image
builds with `--locked`, so `bump-version.sh` rewrites both files in one commit
through the Git Data API instead of the single-file Contents API the other
kinds use.

## Workflow

1. Verify tools and root. The scripts need `git`, `gh`, `python3`, `awk`, and
   `base64`; they do not need `jq`, which is absent on this machine.

   ```bash
   git rev-parse --show-toplevel
   test -f .gitmodules
   gh auth status
   ```

2. Build repository list:
   - Add `.` first.
   - Read submodule paths with Git config, not manual text parsing:

     ```bash
     git config -f .gitmodules --get-regexp '^submodule\..*\.path$'
     ```

   - Skip declared submodules that are not initialized Git repositories.

3. For each repository path:
   - Resolve and record `origin` URL.
   - Refresh remote refs without changing local branches:

     ```bash
     git -C <path> fetch --prune origin
     ```

   - Verify both refs:

     ```bash
     git -C <path> show-ref --verify --quiet refs/remotes/origin/dev
     git -C <path> show-ref --verify --quiet refs/remotes/origin/deploy
     ```

   - If either remote branch does not exist, mark `skipped: missing dev` or
     `skipped: missing deploy`. This is expected, not an error, for a
     repository that has never had a `deploy` branch cut yet; report it like
     any other skip and never create the branch.
   - Count source-only commits (commits reachable from `dev` but not yet on
     `deploy`; commits only on `deploy` do not affect this count and do not
     block promotion):

     ```bash
     git -C <path> rev-list --count origin/deploy..origin/dev
     ```

   - If count is `0`, mark `skipped: up to date`. Do not create a PR.
   - Record the pre-merge `deploy` SHA. Step 12 needs it: after the merge,
     `origin/deploy..origin/dev` is empty and no longer shows what shipped.

     ```bash
     git -C <path> rev-parse origin/deploy
     ```

3a. Check manual balance edits on every deployment, **before** skipping an
    up-to-date database or computing the final plan. For a scoped deployment
    report the result but keep unrelated database changes out of that release.
    Read database/AGENTS.md, its workflow and the existing-parameter section
    of register-game-object. Use Node 22.12+ and the ignored root .db.env
    configured for dev (see test-env/references/initialize-db-env.md).

    ```bash
    git -C database fetch --prune origin '+refs/heads/*:refs/remotes/origin/*'
    npm ci --prefix .agents/skills/deploy/scripts/balance --ignore-scripts --no-audit --no-fund
    node .agents/skills/deploy/scripts/balance/capture.cjs
    ```

    The tool replays database origin/dev in an in-memory PostgreSQL instance
    and compares parameter_values by game object and parameter name to a
    read-only dev transaction. Environment-specific IDs are excluded. Do not
    use the last dev snapshot alone. It may already include manual edits.

    - Include the resulting old and new values in step 5. If there are none,
      create no SQL. Never treat a failed comparison as zero changes. Resolve
      history mismatches, duplicate or missing rows, and connection errors
      before promoting database. Report unresolved cases and continue with
      independent components.
    - After approval, if changes exist, create or reuse a database issue and
      isolated feature worktree at origin/dev per the database workflow.
      Check the open PR chain first. Reuse a pending capture PR instead of
      generating a duplicate. If its base contains unapplied migrations, wait
      for them to reach dev and repeat the comparison. Preserve shared checkouts.
    - Run the command below from the monorepo root. The tool chooses the next
      number across fetched origin branches and local database worktrees.
      It verifies the proposed migration
      twice in memory and writes one new SQL file under migration/. Compare
      the values again with the approved plan before committing. If they
      changed, present the revised plan first.

      ```bash
      node .agents/skills/deploy/scripts/balance/capture.cjs --write-to "$DATABASE_WORKTREE"
      (cd "$DATABASE_WORKTREE" && bash scripts/ci/validate-migrations.sh origin/dev)
      ```

    - Publish only the new SQL through a database feature PR with the required
      label, assignee and issue link. Wait for review and normal merge to dev.
      Never push directly to dev or apply generated SQL to a shared DB.
      Refresh database refs, wait for the dev migration, repeat the comparison
      until clean, and recompute step 3 for database. Include the SQL in the
      database promotion and verify its migration before dependent releases.
      If blocked, link the pending PR and hold dependent changes. Record the
      dev pointer update separately under the root submodule rules.


4. Build the release plan for the versioned components:

   ```bash
   .agents/skills/deploy/scripts/plan-versions.sh
   ```

   The script fetches, then prints one tab-separated row per component:
   `path`, `owner/repo`, `file`, `kind`, `commits`, `deploy_version`,
   `dev_version`, `level`, `next_version`, `state`.

   It derives `level` from the Conventional Commit subjects and bodies in
   `origin/deploy..origin/dev`, ignoring merge commits:

   - `MAJOR` when any commit uses a `!` marker such as `feat!:` or `fix(api)!:`,
     or carries a `BREAKING CHANGE` trailer.
   - `MINOR` when any commit is `feat:` or `feat(scope):`.
   - `PATCH` otherwise, including commits whose subject is not a Conventional
     Commit at all.

   `state` is one of:

   - `bump`: `dev` and `deploy` hold the same version, so this promotion bumps it.
   - `already bumped`: `dev` already carries a version ahead of `deploy`, left
     over from a promotion that was blocked after its bump commit landed. Reuse
     `dev_version` and do not bump again.
   - `skipped: up to date`, `skipped: missing <branch>`, `failed: <reason>`.

5. Show the plan and get explicit approval before writing anything:

   | Repository | Commits | Level | Version |
   |---|---:|---|---|
   | owner/repo | 4 | minor | 0.7.0 to 0.8.0 |
   | owner/repo | 2 | - | 0.0.2 (already bumped) |

   State the level for each bump and which commit drove it. Stop here when the
   user wants a different level, and pass the corrected `next_version` through
   step 6 unchanged. Do not proceed without approval.

6. Commit the bump onto `dev` for every `bump` row:

   ```bash
   .agents/skills/deploy/scripts/bump-version.sh <owner/repo> <file> <kind> <old> <new>
   ```

   The script reads the file from `dev` through the GitHub Contents API,
   replaces the single version line, refuses to commit when the diff is anything
   other than that one line, and pushes the commit
   `chore(release): <repo> v<new>` straight to `dev`. It prints the new commit
   SHA. No local checkout is touched.

   Then refresh the remote refs so the bump commit is visible locally:

   ```bash
   git -C <path> fetch --prune origin
   ```

   If a bump fails, mark the repository `failed: bump` and do not open or merge
   its PR. Leave the other repositories running.

7. For each repository with source-only commits:
   - Run every GitHub command with explicit `-R <owner/repo>`.
   - Find an existing open PR whose base is `deploy` and head is `dev`.

     ```bash
     gh pr list -R <owner/repo> --state open --base deploy --head dev \
       --json number,url
     ```

   - Reuse that PR when found. Never create a duplicate. A reused PR picks up the
     bump commit automatically because its head is `dev`.
   - Otherwise create:

     ```bash
     gh pr create -R <owner/repo> --base deploy --head dev \
       --title "Deploy dev to deploy" \
       --body "Promotes the current dev branch to deploy."
     ```

8. Validate PR before merge:
   - Confirm base is `deploy`, head is `dev`, state is open, and PR is mergeable.
   - Confirm the head commit includes the bump for versioned components.
   - Wait for required checks:

     ```bash
     gh pr checks -R <owner/repo> <pr> --required --watch --fail-fast
     ```

   - If no required checks are configured, continue.
   - If checks fail, PR conflicts, reviews are required, or protection blocks merge, leave PR open and mark `blocked`.

9. Merge eligible PR:

   ```bash
   gh pr merge -R <owner/repo> <pr> --merge
   ```

   Do not pass `--admin`, `--auto`, or `--delete-branch`.

10. Tag and release each merged versioned component. A tag without a release is
    not done: the client build workflow triggers on `release: published`, so a
    bare tag ships nothing. Always end this step with a release that exists.

    Refresh refs including tags, then check the release and the tag separately:

    ```bash
    git -C <path> fetch --prune --tags --force origin
    gh release view -R <owner/repo> v<new> --json tagName   # release present?
    git -C <path> rev-parse -q --verify refs/tags/v<new>    # tag present?
    git -C <path> rev-parse origin/deploy                   # what deploy points at
    ```

    Then take exactly one branch:

    - Release exists: mark `released: existing`, create nothing.
    - No release, no tag: create both on the tip of `deploy`.

      ```bash
      gh release create -R <owner/repo> v<new> \
        --target "$(git -C <path> rev-parse origin/deploy)" \
        --title "<path> v<new>" \
        --generate-notes
      ```

    - No release, tag already points at the tip of `deploy`: create the release
      on the existing tag. Omit `--target`; it is ignored for an existing tag.

      ```bash
      gh release create -R <owner/repo> v<new> \
        --title "<path> v<new>" \
        --generate-notes
      ```

    - No release, tag points at a different commit: report `blocked: tag exists`.
      Never move or delete the tag.

    Verify before reporting success:

    ```bash
    gh release view -R <owner/repo> v<new> --json tagName,isDraft,publishedAt
    ```

    - A missing release, or one with `isDraft: true` or a null `publishedAt`,
      counts as a failure, not a success: the build workflow never fires.
    - Tag name is always `v<version>`, matching the version file value.
    - Never tag a repository whose merge was `blocked` or `failed`.
    - A release failure after a successful merge is reported as
      `merged, release failed: <reason>`. It never rolls back the merge.
    - Before the final report, re-check every versioned repository that carries a
      tag from an earlier promotion but no matching release, and backfill it
      through the existing-tag branch above. Report each backfill as
      `released: backfilled v<version>`.

    - For a game release, wait for the public local-server bundle workflow.
      Check each ZIP against its SHA-256 through the anonymous download URL.
      Match the platform set to the release tag's packaging workflow. Never
      assume an older tag has a Windows ARM64 bundle.
    - After a game or lobby rollout, read the production `GET /api/offline-pack`.
      Compare `localServer.version` and the platform URLs with the verified
      public bundles. If they differ, report the local-server rollout as pending.
      Set `LOCAL_SERVER_VERSION` without the v prefix through the normal lobby
      configuration rollout and enable `LOCAL_SERVER_WINDOWS_ARM64_ENABLED` only
      for versions with a verified Windows ARM64 ZIP. Verify the API again.
      Preserve the previous working version if publishing fails.
    - For a desktop release, verify the three supported install ZIPs, update
      ZIPs and manifests. Check each update size and SHA-256. Intel retirement
      notices are never downloads to advertise. Run native Mac smoke checks
      separately and report their status independently of Linux packaging.

11. Report one row per repository:

    | Repository | Commits | Version | PR | Result |
    |---|---:|---|---|---|
    | owner/repo | 3 | 0.7.0 to 0.8.0 | URL | merged, released v0.8.0 |
    | owner/repo | 1 | - | URL | merged |
    | owner/repo | 0 | - | - | skipped: up to date |
    | owner/repo | - | - | - | skipped: missing deploy |
    | owner/repo | 2 | 0.1.0 to 0.1.1 | URL | blocked: checks failed |

    End with totals for `merged`, `released`, `skipped`, `blocked`, and `failed`.

12. Publish the release updates as part of every Arcane Casters deployment.
    The user has requested recurring publication on the three destinations below.
    Honor draft-only requests and narrower scopes. Do not repeat a post or a
    store submission on a retry, a website-only promotion, or a partial rerun.
    Use each merged repository's pre-merge `deploy` SHA from step 3 through
    its verified merge commit. Confirm the changes are playable on the linked
    platform before announcing availability. Skip announcements without
    player-facing changes. Handle blocked channels independently.

    - [X](../x-post/SKILL.md): publish one English post with a reviewed image
      on @arcanecastersof. Check the signed-in handle and recent posts first.
    - [itch.io](../itch-devlog/SKILL.md): publish separate English and Korean devlogs
      after the itch upload succeeds. Verify each post's Languages field
      (English only or Korean only), images, tags and public URL.
    - Google Play: for a new Android release, confirm the release-triggered
      Android job uploaded the signed bundle to internal testing. Match both
      version name and version code for `com.team6515.wordonline` in Play Console.
      Use that bundle for Production, add the Korean notes from itch-devlog,
      keep the existing country targeting and submit this release for review.
      Check the release summary, warnings and pending changes before submission.
      Do not publish an older pending version or bundle unrelated changes.
      Keep managed publishing off for Arcane Casters. Google Play publishes
      approved updates automatically. If the setting has changed, check for
      unrelated pending changes before turning it off. Verify the target version
      is available on the Production track. Report internal upload,
      review, approval and actual availability separately.
    - [Website news](../website-news/SKILL.md): open the bilingual draft PR
      for review. After it merges, if only this approved news is outstanding,
      promote website dev to deploy using steps 7–9 and verify the version at
      https://theevilent.com/arcane-casters/news. Do not recurse into step 12.

    Use the connected publishing tools or signed-in browser. If a login or
    account switch requires the owner, preserve drafts and request the missing
    step. Never substitute a personal account. Report verified public links,
    store status, and any pending channels. Do not report drafts as published.

## Failure Handling

- `fetch` network failure: retry once with escalated execution when sandbox networking is likely responsible.
- GitHub auth failure: retry with user session credentials through escalated execution.
- Ambiguous multiple matching PRs: do not merge; report `blocked`.
- Bump rejected because the version line is missing, duplicated, or the diff is
  larger than one line: report the exact script error and skip that repository.
  Never edit the file by hand to work around it.
- Contents API `409` or `422 sha mismatch`: someone pushed to `dev` between the
  plan and the bump. Re-run `plan-versions.sh` for that repository and retry once.
- Merge command failure: refresh PR state once, report exact GitHub reason, continue to next repository.
- Tag name already taken by a different commit: report `blocked: tag exists`, and
  do not move or delete the existing tag.
- `release create` refusing with `tag already exists`: the `--target` was passed
  for a tag that is already on the remote. Retry once without `--target`.
- Release created but `gh release view` reports it as a draft: publish it with
  `gh release edit -R <owner/repo> v<new> --draft=false`. `release: published`
  never fires for a draft.
