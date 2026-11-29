# Legacy economy planner

The [legacy planner](https://luckman.github.io/wl-build-order-planner-legacy/) preserves the old
Light and Dark economy. The [current planner](https://luckman.github.io/wl-build-order-planner/)
continues separately. This legacy release comes from stable `master` commit
`6c682338e6b9e392a3a8ef9011c3910538b846ee`, verified against remote `master` on 2026-11-29.
The catalog, simulation, defaults and v2 formats are unchanged from that snapshot.

## Existing saves and links

Both GitHub Pages sites use the same `https://luckman.github.io` origin. In the same browser and
browser profile, legacy can restore the existing v2 drafts and saved personal profiles for each
faction. See [draftStorage.ts](../src/game/draftStorage.ts) and
[profileStorage.ts](../src/game/profileStorage.ts) for the exact keys. The active-faction preference
is shared. Reloading restores the most recently saved draft.

The new-economy planner uses separate v3 drafts and profiles; no migration is performed here.
Until the main site switches to v3, both old-economy sites share v2 storage. Editing the same faction
in both can overwrite its saved draft or profile; tabs do not synchronize live. Export a JSON backup
before working in both. Saves do not transfer across browsers, browser profiles or devices automatically.

Legacy **Copy link** uses the current page address, so links created on the published legacy site
point back to legacy. To reopen an old main-site v2 link, replace only
`/wl-build-order-planner/` with `/wl-build-order-planner-legacy/`, keeping the entire `#build=...`
fragment intact. For example:

```text
https://luckman.github.io/wl-build-order-planner/#build=...
https://luckman.github.io/wl-build-order-planner-legacy/#build=...
```

The ellipsis represents the original full payload, not literal link content. Existing v2 JSON
files still work through **Share / Import → JSON files**. No v2 redirect, format conversion or
storage migration is added to the current planner. See the [file guide](BUILD_ORDER_FILES.md).

## Explicit publication

The authoritative source remains `legacy-economy` in
[the original repository](https://github.com/luckman/wl-build-order-planner).
Create an empty `luckman/wl-build-order-planner-legacy` repository without an initial commit.
Its visibility must permit Pages on the owner's account. Do not merge new-economy work into legacy.

From the prepared legacy worktree, use these commands (no force push):

```powershell
git switch legacy-economy
git status --short
git log -1 --format="%H %s"
git push https://github.com/luckman/wl-build-order-planner.git legacy-economy:legacy-economy
git push https://github.com/luckman/wl-build-order-planner-legacy.git legacy-economy:legacy-economy
```

Push only the reviewed release commit with a clean worktree. Both pushes must publish the same
commit. A rejected push needs investigation, not a force push. These commands do not push `master`.

In the **legacy repository only**:

1. After the first push, set **Settings → General → Default branch** to `legacy-economy`.
2. Under **Settings → Actions → General**, enable Actions and allow the actions used in
   [pages.yml](../.github/workflows/pages.yml). Organization policies must allow them too.
3. Under **Settings → Pages → Build and deployment**, select **GitHub Actions** as the source.
4. Under **Settings → Environments → github-pages → Deployment branches and tags**, allow
   `legacy-economy` (use a selected-branch rule if restrictions are enabled). Satisfy any configured
   protection/reviewer rules. Do not leave a rule allowing only `master`.
5. In **Actions → Deploy legacy GitHub Pages**, run the workflow with `legacy-economy` selected
   if the initial push did not deploy successfully before Pages was configured.
6. Confirm the successful run's repository, branch and full commit SHA, then open
   `https://luckman.github.io/wl-build-order-planner-legacy/`. Record the workflow URL and SHA.

The workflow uses the existing build, Pages artifact and deployment actions. Its job requires both
the exact legacy repository and `refs/heads/legacy-economy`, including manual runs. Pushing this
branch to the original repository skips the deploy job. Leave the original repository's default
branch, `master` workflow, Pages settings and deployment environment unchanged. Check its Actions
history to confirm the legacy push did not deploy over the main site.

## Acceptance after publication

Check both Light and Dark, loaded images/assets, the **Legacy economy** banner, browser title and
current-planner link. Restore existing v2 drafts and profiles, edit and reload, export and import a
v2 file, and reopen a generated share link. Also try an old main-site link with only its path changed.
Verify v2/v3 drafts and profiles stay separate under the same origin, using the preview when needed;
do not release the new economy for this check. Shared faction preference and temporary v2 overlap
are expected. Local release-candidate checks do not replace these published-site checks.

## Urgent fixes and retirement

Only super urgent fixes are expected. Report them in
[the original repository's Issues](https://github.com/luckman/wl-build-order-planner/issues), including
the legacy URL, faction, build link or JSON, expected behavior and reproduction steps.
Make fixes on the original repository's `legacy-economy` branch, run build, typecheck, non-watch Jest
and relevant browser checks, add a dated changelog entry, then repeat both explicit pushes above.
Never merge `master` or the new-economy preview into this frozen branch to publish a fix.

The expected lifetime is about two to three months. Retirement is a manual owner decision; no
expiry or scheduled deletion exists. When ready, warn users to export their plans, then unpublish
the legacy site in the legacy repository's Pages settings and disable its deployment workflow to
prevent accidental republication. Keep the original legacy branch for reference. Retiring legacy
must not alter the main site's settings or delete shared browser storage.
