# Changelog

Notable changes to gitdrive, newest first.

## [Unreleased]

### Added
- Your own folders, including folders inside folders.
- A Trash page to restore deleted files or remove them for good.

### Changed
- Files can be up to 50 MB (was 4 MB). Behind nginx, set `client_max_body_size 55m;`.

## [1.0.1] - 2026-12-30

### Added
- An About page with the version and developer.
- An open source and disclaimer section in Help.
- A profile page for your name and picture.

## [1.0.0] - 2026-12-30

First stable release.

- Files stored in your own private GitHub repository, sorted into folders by type.
- Upload several files with progress; preview, download, rename, move and delete, one or many at once.
- Instant search, list and grid views, recent files, light and dark themes.
- Built-in login, with password reset confirmed by a GitHub token.
- Windows installer with in-app updates, a ready-made Docker image, or Node.js.

If you cloned gitdrive before 1.0.0, back up your `data` folder and clone again: the history was restarted.

[1.0.1]: https://github.com/shahriyar-nabil/gitdrive/releases/tag/v1.0.1
[1.0.0]: https://github.com/shahriyar-nabil/gitdrive/releases/tag/v1.0.0
