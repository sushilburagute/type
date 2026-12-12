# type

type, format, compare, copy. nothing else.

`type` is a text scratchpad that is ready to type into the instant it loads. paste something in, run a format over it, compare it with another editor, copy it back out. the app processes your text in the browser, with no account or application backend.

live at [type.sush.dev](https://type.sush.dev).

![type](docs/screenshot.png)

## try it

| task                   | how                                                                                                |
| ---------------------- | -------------------------------------------------------------------------------------------------- |
| format part of a draft | select the text and open the **Aa** menu. use **mod+k** for a live preview.                        |
| inspect a paste        | choose the suggested operation next to the word count or open **tools**.                           |
| compare two revisions  | choose **try a diff** on a blank page. use **F7/F8** to navigate and **A → B** to transfer a line. |
| keep a version         | use **tools → workspaces** to save a named snapshot.                                               |
| work offline           | load the site once over HTTPS and allow installation to finish. reopen it in the same browser.     |

[Markdown preview](docs/screenshot-tools.png) · [Compare](docs/screenshot-compare.png) · [Mobile editor](docs/mobile.png) · [Mobile tools](docs/mobile-tools.png) · [Mobile comparison](docs/mobile-compare.png)

## features

- the first textarea is focused and typeable at first paint
- up to 8 editors side by side, each with its own title
- 28 formats in four groups: case, lines, wrap, encode (see [docs/formats.md](docs/formats.md))
- choose **try a diff** in a blank workspace to open two editable travel plans. the examples persist like other editors.
- search for **duplicate editor** to copy the active text into a new editor before formatting
- command palette (`mod+k`) that searches formats and app commands
- compare any two editors with a git-style diff, split or unified, with word-level highlights
- live stats: chars, words, lines, sentences, reading time
- copy the whole editor in one click or one shortcut
- system themes plus six VS Code-inspired palettes, with three accents and no flash on reload
- mono, serif or sans editor font, loaded only when picked
- localStorage keeps settings and small drafts. IndexedDB holds larger workspaces and named snapshots. if saving fails, export your text before leaving
- press `?` outside text fields to see keyboard shortcuts

## keyboard shortcuts

`mod` is `ctrl` on windows and linux, `cmd` on mac.

| keys                    | action              |
| ----------------------- | ------------------- |
| `mod+k`                 | command palette     |
| `mod+f`                 | find and replace    |
| `mod+o`                 | files               |
| `mod+z` / `mod+shift+z` | undo / redo         |
| `mod+shift+n`           | new editor          |
| `mod+shift+w`           | close active editor |
| `mod+shift+c`           | copy active editor  |
| `mod+shift+d`           | compare editors     |
| `mod+shift+u`           | uppercase           |
| `mod+shift+l`           | lowercase           |
| `mod+shift+t`           | title case          |
| `mod+shift+j`           | json pretty         |
| `mod+/`                 | toggle theme        |
| `alt+1…8`               | focus editor 1–8    |
| `?`                     | keyboard shortcuts  |
| `esc`                   | close overlay       |

undo and redo handle matching transformations and otherwise use native textarea history. more in [docs/shortcuts.md](docs/shortcuts.md).

## fonts and themes

- fonts: geist mono (default), newsreader (serif), space grotesk (sans). only geist mono ships on the critical path; the others load when you pick them.
- themes: system, light, dark, dark modern, light modern, monokai, solarized dark, quiet light and abyss. switching animates with a circular reveal, or happens instantly under `prefers-reduced-motion`.
- accents: blue, red, green. the accent drives focus rings, the wordmark, active states, diff highlights and text selection.
- icons: phosphor.

see [docs/theming.md](docs/theming.md).

## privacy and analytics

the editor processes documents locally. clipboard comparisons create an ordinary persisted editor. JWT decoding only reads the header and payload. avoid pasting active credentials. [storage, recovery and privacy](docs/workflows.md) explains retention, conflicts and deletion.

google analytics 4 is optional and off by default. to turn it on, set `VITE_GA_MEASUREMENT_ID` (see `.env.example`). when set, the gtag script loads only after your first interaction, respects do not track, uses `anonymize_ip`, and never receives editor content. the only things sent are event names like `format`, `copy`, `compare_open`, `add_editor` and `font`, with coarse parameters such as which format id was used.

## quick start

requires node 24 or newer (`.nvmrc` says 24) and pnpm 12.4.1.

```sh
git clone https://github.com/sushilburagute/type.git
cd type
corepack enable pnpm   # or: npm i -g pnpm
pnpm install
pnpm dev
```

## scripts

| script               | what it does                                                                         |
| -------------------- | ------------------------------------------------------------------------------------ |
| `pnpm check`         | lint, format check, typecheck, coverage, build and size                              |
| `pnpm build:e2e`     | build for Playwright with analytics disabled                                         |
| `pnpm bench`         | warm editor, key events, 10 MiB persistence and 100k-line comparison after build:e2e |
| `pnpm extension`     | build a local Chromium extension in artifacts/type-extension.zip                     |
| `pnpm dev`           | start the vite dev server                                                            |
| `pnpm build`         | typecheck (`tsc -b`) then build to `dist/`                                           |
| `pnpm preview`       | serve `dist/` on port 4173                                                           |
| `pnpm lint`          | eslint                                                                               |
| `pnpm format`        | prettier, write                                                                      |
| `pnpm format:check`  | prettier, check only                                                                 |
| `pnpm typecheck`     | `tsc -b --noEmit`                                                                    |
| `pnpm test`          | vitest, single run                                                                   |
| `pnpm test:watch`    | vitest in watch mode                                                                 |
| `pnpm test:coverage` | vitest with v8 coverage and thresholds                                               |
| `pnpm e2e`           | playwright against the production build (see below)                                  |
| `pnpm e2e:ui`        | playwright ui mode                                                                   |
| `pnpm size`          | check the entry chunk against the bundle budget                                      |

## project layout

```
src/
  components/   one component per folder, colocated *.test.tsx
  constants/    formats, shortcuts, fonts, accents, limits, storage keys
  features/     tools, workers, history, comparison and local snapshots
  hooks/        editor content, shortcuts, theme, fonts, clipboard, view transitions
  store/        zustand stores: editors, settings, ui, migrations
  types/        shared types: editor, settings, format, diff, shortcut
  utils/        pure functions: text formats, diff, storage, analytics, clipboard
  styles/       index.css (tailwind + tokens), theme.css, fonts.css, transitions.css
  test/         vitest setup and mocks
e2e/            playwright specs, run against `vite preview`
docs/           architecture, formats, shortcuts, theming, performance
plan/           the approved implementation plan
scripts/        check-bundle-size.mjs
```

more in [docs/architecture.md](docs/architecture.md).

## stack

vite 8, react 19, typescript (strict), tailwind css v4, zustand 5, jsdiff 9, vitest 5 with testing library, playwright, eslint flat config with prettier, pnpm 12.4.1. deployed on vercel as a static spa.

## deploying

the site is a static build; any static host works. on vercel:

1. import the repo. the framework preset is vite and `vercel.json` sets the build command, output directory, spa rewrite and cache headers.
2. optionally add the `VITE_GA_MEASUREMENT_ID` environment variable. leave it unset to ship without analytics.
3. deploy.

## performance budget

`pnpm size` checks both the entry file (80 KiB gzip) and startup JavaScript including preloads (104 KiB gzip). see [performance](docs/performance.md) for the benchmark methodology.

[Product guide](docs/workflows.md) · [Architecture decisions](docs/decisions.md) · [Roadmap](docs/roadmap.md) · [Release setup](docs/release.md)

## contributing

issues and pull requests are welcome. read [CONTRIBUTING.md](CONTRIBUTING.md) first; it covers setup, the pr checklist and how to add a format or a shortcut.

## license

[mit](LICENSE), © 2026 sush.

made by [sush](https://sush.dev)
