# Changelog

Notable changes to gitdrive, newest first.

## [1.2.1] - 2027-01-02

### Fixed
- The Docker image builds again; 1.2.0 was published for Windows only.
- This release also lets the new update window show its first update.

## [1.2.0] - 2027-01-02

### Added
- Drag files onto a folder to move them.
- Trash has its own place in the menu.

### Changed
- New screenshots and documentation for folders, Trash and updates.
- Windows app: an update window with live progress, a Check for updates button, checks while the app is open, and a What's new note after updating.

## [1.1.0] - 2027-01-02

### Added
- Your own folders, including folders inside folders.
- A Trash page to restore deleted files or remove them for good.
- Windows app: a loading screen, right-click copy and paste, remembered window size, notices for finished downloads, a log file, and menu items for the data folder, log file and version.

### Changed
- Files can be up to 50 MB (was 4 MB). Behind nginx, set `client_max_body_size 55m;`.

### Fixed
- Windows app: it starts when its usual port is taken, restarts its server if that stops, closes fully with preview windows open, opens the Email link, and answers **Check for updates**.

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
