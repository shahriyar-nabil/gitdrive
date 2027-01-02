<div align="center">

![gitdrive: your documents, stored in your own GitHub](docs/banner.svg)

**A self-hosted document drive that stores every file in your own private GitHub repository.**

[![Latest release](https://img.shields.io/github/v/release/shahriyar-nabil/gitdrive?label=Release&color=f07843)](https://github.com/shahriyar-nabil/gitdrive/releases/latest)
[![Build](https://github.com/shahriyar-nabil/gitdrive/actions/workflows/check.yml/badge.svg)](https://github.com/shahriyar-nabil/gitdrive/actions/workflows/check.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-171918.svg)](LICENSE)

[Download for Windows](https://github.com/shahriyar-nabil/gitdrive/releases/latest) · [Documentation](docs/GUIDE.md) · [Changelog](CHANGELOG.md) · [Report a bug](https://github.com/shahriyar-nabil/gitdrive/issues/new/choose)

<br>

<img src="docs/screenshots/files-list.png" alt="The My uploads page in the dark theme, with folders, a list of files and Trash in the menu">

</div>

## About

gitdrive gives a GitHub repository the interface of a file drive. You upload a document, and gitdrive commits it to your private repository in a folder that matches its type. Your files stay in your GitHub account and remain accessible without gitdrive.

## Features

- **Your own storage:** a private repository you control, with full history.
- **Batch upload:** drag and drop, with progress and cancel for each file.
- **File management:** list and grid views, preview, rename and move, one file or many at once, with zip download.
- **Folders and Trash:** make your own folders, drag files into them, and restore files you deleted.
- **Instant search:** by file name, type or folder.
- **Password reset:** confirmed with a GitHub token, with no email service needed.
- **Runs anywhere:** Windows app, Docker or Node.js. No service other than GitHub.
- **Updates in the Windows app** with live progress and a note of what changed; update notices elsewhere.
- Light and dark themes, and a mobile layout.

## Installation

| Method | Best for | How |
|---|---|---|
| **Windows app** | Personal use on Windows | [Download the installer](https://github.com/shahriyar-nabil/gitdrive/releases/latest) |
| **Docker** | Servers and home labs | [`docker run`](docs/GUIDE.md#docker) with the ready-made image |
| **Node.js** | Any system with Node.js 22.13+ | `npm install && npm run build && npm start` |

For Node.js or Docker Compose, clone the repository first:

```sh
git clone https://github.com/shahriyar-nabil/gitdrive.git
cd gitdrive
```

Then open <http://localhost:3000>, create your account and [connect GitHub](docs/GUIDE.md#connect-github).

## Documentation

| Topic | |
|---|---|
| Install | [Windows](docs/GUIDE.md#windows-app) · [Own computer](docs/GUIDE.md#own-computer) · [Docker](docs/GUIDE.md#docker) · [Home network](docs/GUIDE.md#home-network) · [Server with HTTPS](docs/GUIDE.md#server-with-https) |
| Operate | [Updating](docs/GUIDE.md#updating) · [Backup and restore](docs/GUIDE.md#backup-and-restore) · [Settings](docs/GUIDE.md#settings) |
| Help | [Troubleshooting](docs/GUIDE.md#troubleshooting) · [Password reset](docs/GUIDE.md#i-forgot-my-password) |

## Screenshots

All screenshots show sample files.

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/files-grid.png" alt="Grid view of the Images folder in the light theme"></td>
    <td width="50%"><img src="docs/screenshots/upload.png" alt="Upload page with a drag-and-drop area"></td>
  </tr>
  <tr>
    <td align="center">Grid view</td>
    <td align="center">Upload</td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/login.png" alt="Login page explaining the three setup steps"></td>
    <td align="center"><img src="docs/screenshots/mobile.png" alt="My uploads on a phone" width="240"></td>
  </tr>
  <tr>
    <td align="center">Sign in</td>
    <td align="center">Mobile</td>
  </tr>
</table>

## Security and limitations

Passwords are hashed with scrypt, GitHub tokens are encrypted with AES-256-GCM, and uploads to public repositories are refused. Before you rely on gitdrive, note that:

- whoever runs an installation can use the tokens stored in it, so limit each token to one repository;
- files can be up to 50 MB each;
- a deleted file goes to Trash, and stays in the Git history even after you remove it from there;
- GitHub is not a general-purpose file host, so heavy use may exceed its limits or terms.

See the [security policy](SECURITY.md) for details and for reporting a vulnerability.

## Contributing

Contributions are welcome. Read the [contributing guide](CONTRIBUTING.md) to set up the project and open a pull request.

## License

Released under the [MIT License](LICENSE).
