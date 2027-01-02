# Contributing to gitdrive

Thank you for helping. Bug reports, ideas and pull requests are welcome.

## Reporting bugs and ideas

[Open an issue](https://github.com/shahriyar-nabil/gitdrive/issues/new/choose). Never include tokens, passwords or keys. For security problems, follow the [security policy](SECURITY.md) instead.

## Development setup

You need Node.js 22.13 or newer and Git.

```sh
git clone https://github.com/shahriyar-nabil/gitdrive.git
cd gitdrive
npm install
npm run dev
```

| Command | Purpose |
|---|---|
| `npm run dev` | Development server |
| `npm run typecheck` | TypeScript check |
| `npm test` | Unit tests |
| `npm run test:e2e` | Sign-in, upload, folder, Trash and drag-and-drop tests in Chrome, after a build |
| `npm run build` | Production build |

## Project layout

| Path | Contents |
|---|---|
| `app/` | Pages, server actions and the file API (password reset in `app/reset/`) |
| `components/` | Shared interface components |
| `lib/` | Authentication, encryption, GitHub and database code |
| `test/` | Unit tests |
| `desktop/` | Windows app (Electron) |
| `docs/` | Guide and images |

Built with Next.js, React, Tailwind CSS, shadcn/ui, SQLite and the GitHub REST API. File types are mapped to folders in [`lib/files.ts`](lib/files.ts).

## Pull requests

1. Create a branch from `main`.
2. Keep the change focused, and add a test if it changes logic.
3. Run `npm run typecheck` and `npm test`.
4. Describe what changed and why.

## Windows app

Build the installer on Windows:

```sh
npm install
cd desktop
npm install
npm run dist
```

The installer is written to `desktop/dist/`.

To try the update window, set `GITDRIVE_FEED_URL` to a local folder served over HTTP with a `latest.yml`, an installer and a `CHANGELOG.md`. Nothing is installed in this mode.

## Releasing (maintainers)

Update [CHANGELOG.md](CHANGELOG.md): the app shows the notes under the new version's heading, such as `## [1.2.0] - 2027-01-02`. Wait for the build check to pass, then:

```sh
npm version patch
git push --follow-tags
```

The tag builds the Windows installer, publishes a GitHub release once the installer has uploaded, and pushes the Docker image to `ghcr.io`. Installed copies notice the new version.
