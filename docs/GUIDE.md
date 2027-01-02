# gitdrive guide

Pick the situation that matches yours, follow those steps, then [connect GitHub](#connect-github).

| I want to | Go to |
|---|---|
| Install it on Windows like a normal program | [Windows app](#windows-app) |
| Use it on my own computer | [Own computer](#own-computer) |
| Use it without installing Node.js | [Docker](#docker) |
| Open it from my phone or other devices at home | [Home network](#home-network) |
| Put it online | [Server with HTTPS](#server-with-https) |
| Change the code | [Development](#development) |

Then: [Updating](#updating) · [Backup and restore](#backup-and-restore) · [Settings](#settings) · [Troubleshooting](#troubleshooting)

## Windows app

Nothing else to install: no Node.js, Git or Docker.

1. Open the [latest release](https://github.com/shahriyar-nabil/gitdrive/releases/latest) and download `gitdrive-setup.exe`.
2. Run it. The installer is not code-signed, so Windows may show **Windows protected your PC**. Select **More info**, then **Run anyway**.
3. Create your account, then [connect GitHub](#connect-github).

**Updates:** the app checks when it starts and while it is open. When there is a new version, a window shows what is new. Select **Update now**: you see the download progress, then the app installs it and opens again with a short welcome note. Uploads in progress finish first. To check yourself, select **Check for updates** in the left menu.

**Your data** is in `%APPDATA%\gitdrive`. Updates and uninstalling keep it. To back it up, close the app and copy that folder (**gitdrive → Open data folder** shows it).

**Problems:** **gitdrive → Open log file** (press `Alt`) shows what the app did. Attach it to a bug report after checking it for anything private.

The app is reachable from that computer only.

## Own computer

Works on Windows, macOS and Linux.

1. Install [Node.js](https://nodejs.org) 22.13 or newer and [Git](https://git-scm.com).
2. Open a terminal (PowerShell on Windows) and run:

   ```sh
   git clone https://github.com/shahriyar-nabil/gitdrive.git
   cd gitdrive
   npm install
   npm run build
   npm start -- -H 127.0.0.1
   ```

3. Open <http://localhost:3000> and create your account.

`-H 127.0.0.1` keeps the app private to this computer. Keep the terminal open while you use it, and press `Ctrl+C` to stop.

To start it again later:

```sh
cd gitdrive
npm start -- -H 127.0.0.1
```

If port 3000 is taken, add `-p 8080` and open <http://localhost:8080>.

## Docker

1. Install [Docker](https://docs.docker.com/get-docker/). Docker Desktop needs virtualization turned on in your computer's BIOS.
2. Run:

   ```sh
   docker run -d --name gitdrive --restart unless-stopped -p 127.0.0.1:3000:3000 -v gitdrive-data:/data ghcr.io/shahriyar-nabil/gitdrive
   ```

3. Open <http://localhost:3000> and create your account.

To update, download the new image, remove the container and run the command again. Your data stays in the `gitdrive-data` volume.

```sh
docker pull ghcr.io/shahriyar-nabil/gitdrive
docker rm -f gitdrive
```

The image is built for 64-bit Intel and AMD processors.

### With Docker Compose

Use this to keep your settings in a file. It needs [Git](https://git-scm.com).

```sh
git clone https://github.com/shahriyar-nabil/gitdrive.git
cd gitdrive
docker compose up -d
```

| Task | Command (inside the `gitdrive` folder) |
|---|---|
| Stop | `docker compose stop` |
| Start again | `docker compose up -d` |
| See logs | `docker compose logs -f` |
| Remove the container, keep your data | `docker compose down` |
| Remove everything, **including accounts** | `docker compose down -v` |

To use another port, change the first `3000` in `127.0.0.1:3000:3000` in `docker-compose.yml`. Changing that file can make a later `git pull` stop, so note what you changed.

## Home network

Create your account first. The first account created on a new installation is the only one, unless you [allow more](#settings).

- **Node.js:** run `npm start` without `-H 127.0.0.1`.
- **Docker:** change `127.0.0.1:3000:3000` to `3000:3000` in `docker-compose.yml`, then run `docker compose up -d`.

Find the computer's address (`ipconfig` on Windows, `ip addr` on Linux), then open `http://THAT-ADDRESS:3000` on your other device. Allow the app through the firewall if asked.

This connection is **not encrypted**: your password and token can be read by others on the network. Use it only on a network you trust, and set up GitHub from the computer itself.

## Server with HTTPS

You need a server with a persistent disk (such as a VPS) and a domain name pointing to it. Serverless hosts such as Vercel will not work.

1. Install gitdrive using [Own computer](#own-computer) or [Docker](#docker). Keep it listening on `127.0.0.1`.
2. Put a proxy in front that provides HTTPS. With [Caddy](https://caddyserver.com), this is the whole `Caddyfile`:

   ```
   files.example.com {
       reverse_proxy 127.0.0.1:3000
   }
   ```

   With nginx, inside your HTTPS `server` block:

   ```nginx
   client_max_body_size 55m;
   location / {
       proxy_pass http://127.0.0.1:3000;
       proxy_set_header Host $host;
       proxy_set_header X-Forwarded-Proto $scheme;
   }
   ```

   Both `proxy_set_header` lines matter. Without them, uploads can be refused. Without `client_max_body_size`, files over 1 MB fail.

3. Open your domain and **create your account straight away**.

### Keep it running after a restart

Docker restarts the app by itself. For a Node.js install on Linux, create `/etc/systemd/system/gitdrive.service`, replacing the user and folder:

```ini
[Unit]
Description=gitdrive
After=network.target

[Service]
User=youruser
WorkingDirectory=/home/youruser/gitdrive
ExecStart=/usr/bin/npm start -- -H 127.0.0.1
Restart=on-failure

[Install]
WantedBy=multi-user.target
```

```sh
sudo systemctl enable --now gitdrive
```

## Connect GitHub

1. [Create a repository](https://github.com/new). Choose **Private** and tick **Add a README file**.
2. [Create a fine-grained token](https://github.com/settings/personal-access-tokens/new). Under **Repository access**, choose only that repository. Under **Permissions**, set **Contents** to **Read and write**.
3. In gitdrive, open **Settings**, enter `username/repository`, paste the token and select **Connect**.

Tokens expire. When yours does, create a new one and enter it under **Settings → Change repository or token**.

## Development

```sh
git clone https://github.com/shahriyar-nabil/gitdrive.git
cd gitdrive
npm install
npm run dev
```

Changes appear as you edit. Do not use the development server for real hosting. Before opening a pull request, run `npm run typecheck` and `npm test`.

## Files and folders

- Uploads from the **Upload** page are sorted into folders by file type.
- **New folder** on **My uploads** makes your own folder, also inside another one. Open a folder and select **Upload here** to save into it.
- Drag a file onto a folder to move it. Tick several to move them together. The **⋯** menu and the selection bar can move them too.
- **Delete** moves files to **Trash**. Restore them there, or delete them for good. A copy always stays in the repository's Git history.
- Each file can be up to 50 MB.

## Updating

The app shows a notice when a new version is published. Your accounts and settings are kept.

**Node.js:** stop the app, then:

```sh
npm run update
npm start -- -H 127.0.0.1
```

On a Linux service, run `npm run update`, then `sudo systemctl restart gitdrive`.

**Docker Compose:**

```sh
git pull
docker compose pull
docker compose up -d
```

For `docker run`, see [Docker](#docker).

## Backup and restore

Your files are in your GitHub repository. A backup covers accounts, saved connections and the encryption key. Keep it private.

**Node.js:** stop the app and copy the `data` folder. To restore, put it back. If you set `ENCRYPTION_KEY`, back up `.env.local` too.

**Docker:**

```sh
docker compose stop
docker compose cp gitdrive:/data ../gitdrive-backup
docker compose start
```

To restore:

```sh
docker compose stop
docker compose cp ../gitdrive-backup/. gitdrive:/data
docker compose run --rm --user root gitdrive chown -R node:node /data
docker compose up -d
```

## Settings

All are optional. Copy `.env.example` to `.env.local`, edit it, then restart (Docker: `docker compose up -d`).

| Variable | Default | Purpose |
|---|---|---|
| `ALLOW_SIGNUP` | Off | `on` lets others create accounts. Each connects their own repository |
| `ENCRYPTION_KEY` | Generated in the data folder | Keeps the key away from the database. Changing it means reconnecting GitHub |
| `DATA_DIR` | `./data` | Where the database is kept. Docker sets this itself |
| `UPDATE_CHECK` | On | `off` disables the version check |

To make an `ENCRYPTION_KEY`:

```sh
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64'))"
```

## Troubleshooting

### I forgot my password

On the login page, select **Forgot password?** and enter your email, a GitHub token for your connected repository, and a new password. If the old token is lost, [create a new one](https://github.com/settings/personal-access-tokens/new) with access to that repository. You can change your password the same way under **Settings → Change password**.

This does not work if the account never connected a repository. In that case you can remove **all accounts and saved GitHub connections**, then sign up and connect again. Files in your GitHub repository are not touched.

Stop and back up first. Then, for Node.js, inside the `gitdrive` folder:

```sh
node -e "new (require('node:sqlite').DatabaseSync)('data/gitdrive.db').exec('DELETE FROM users')"
```

For Docker, with the app running:

```sh
docker compose exec gitdrive node -e "new (require('node:sqlite').DatabaseSync)('/data/gitdrive.db').exec('DELETE FROM users')"
```

### Other problems

| Problem | What to do |
|---|---|
| No **Sign up** link | An account already exists. Log in, or set `ALLOW_SIGNUP=on` |
| "GitHub rejected the token" | Paste the whole token, or create a new one if it expired |
| "Repository not found" | Check the spelling and the token's repository access |
| "That repository is public" | Make it private on GitHub |
| "The token cannot write" | Set **Contents** to **Read and write** |
| A file will not upload | The limit is 50 MB. Behind nginx, check the settings above |
| `npm run update` stops at `git pull` | You changed a project file. Run `git status`, then undo or save that change |
| "Too many attempts" | Wait 15 minutes |
