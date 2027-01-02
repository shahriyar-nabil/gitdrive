# Security policy

## Supported versions

Only the latest release receives fixes.

## Reporting a vulnerability

Please do not open a public issue. [Report it privately](https://github.com/shahriyar-nabil/gitdrive/security/advisories/new) and include the version, the steps to reproduce and the possible impact.

## How gitdrive protects data

| Area | Behaviour |
|---|---|
| Passwords | Hashed with scrypt |
| GitHub tokens | Encrypted with AES-256-GCM |
| Repository | Uploads are refused if it is public |
| Previews | PDFs, raster images and plain text only. Everything else downloads |
| Accounts | Only the first can be created, unless `ALLOW_SIGNUP=on` |
| Paths | Hidden names such as `.github` cannot be read or written through the app |

## Known limits

- Whoever runs an installation holds the encryption key and can use the stored tokens. Use only an installation run by someone you trust, and limit each token to one repository.
- By default the key sits next to the database, so anyone who can read the data folder can read the tokens. On a server, set `ENCRYPTION_KEY` to keep it elsewhere.
- There is no email verification.
- Deleting a file, also from Trash, does not remove it from the Git history.
- A password is reset with a GitHub token that can access the connected repository, so anyone with write access to that repository can reset it.
- Installed Windows apps update from this repository's releases, and the installer is not code-signed.
