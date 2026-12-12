# Build and release

Run `pnpm check` for local quality gates. Run `pnpm build:e2e` and `pnpm e2e` for the browser matrix. Install Chromium, Firefox and WebKit through Playwright first. Chromium captures theme baselines in `e2e/screens`. Review changes visually before updating snapshots.

`pnpm build` creates the production site, sitemap, icon sizes, service worker and nine static tool directories. Host the contents of `dist` at the origin root over HTTPS. Test installation and opening a file on a browser and OS that support file handlers.

`pnpm extension` rebuilds with analytics disabled and writes `artifacts/type-extension.zip`. Extract it and load the folder as an unpacked Chromium extension. Its toolbar button opens the local scratchpad. CI also archives the zip and a runtime license inventory.

## Hosted setup

- Use conventional pull request titles and squash merges. Require the title and CI jobs in branch protection. Dependabot groups weekly minor and patch updates. Review any new license identifier before extending the inventory.
- The repository workflow runs CodeQL and Gitleaks. Private repositories may need additional GitHub security features. Enable native secret scanning and push protection where available.
- For same-repository PR previews, set repository variables `VERCEL_PROJECT_ID` and `VERCEL_ORG_ID` and put `VERCEL_TOKEN` in the protected preview environment. Only the prebuilt test artifact is sent. Leave the variables unset when using the Vercel Git integration.
- To generate release PRs and changelog entries from conventional commits, enable workflow PR creation and set `RELEASE_PLEASE_ENABLED=true`. Review and merge the generated release PR to publish a GitHub release. This does not publish an extension to a store.
