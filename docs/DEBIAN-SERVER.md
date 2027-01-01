# Run the Keystone web server on a Debian server (LAN)

These steps set up the Keystone web server on a Debian computer in your house.
The server runs from a GitHub clone, starts at boot, restarts if it stops, and
can update itself from GitHub after each release when **Admin → Server → Update
after release** is switched on (off by default). All commands run in a terminal
on your PC or in an SSH session on the Debian server.

In this guide the Debian server is:

- User: `victor`
- Local IP: `192.168.1.118`

Replace `/home/victor/keystone` below if you clone to another folder.

## 1. Connect with SSH

From the computer where you are now:

```bash
ssh victor@192.168.1.118
```

If the connection is refused, make sure the Debian server is on and OpenSSH is
installed (`sudo apt install -y openssh-server` on the server itself).

## 2. Install the build tools on the Debian server

Run these commands in the SSH session:

```bash
sudo apt update
sudo apt install -y git curl ca-certificates build-essential pkg-config libssl-dev
```

Install Node.js 22 (Debian's own `nodejs` package can be too old for the web build):

```bash
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs
node --version    # should print v20 or newer
```

Install Rust for the `victor` user:

```bash
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh -s -- -y
source "$HOME/.cargo/env"
rustc --version
```

The first build downloads many Rust packages and needs about 2 GB of free RAM.
If the build is killed with an out-of-memory error, add a 2 GB swap file:

```bash
sudo fallocate -l 2G /swapfile
sudo chmod 600 /swapfile
sudo mkswap /swapfile
sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
```

## 3. Clone the project and build it

```bash
git clone https://github.com/victorfaiers/keystone.git /home/victor/keystone
cd /home/victor/keystone
```

Build without changing the version on the server, so the checkout stays clean
for future updates:

```bash
KEYSTONE_SKIP_VERSION_BUMP=1 bash scripts/setup.sh
```

This builds the browser study engine, the website, the web app and the release
server (`target/release/keystone-server`). It can take several minutes.

## 4. Make the `.env` file

```bash
cp .env.example .env
nano .env
```

Set these values and save with `Ctrl+O`, `Enter`, `Ctrl+X`:

```dotenv
KEYSTONE_HOST=0.0.0.0
KEYSTONE_PORT=3001
KEYSTONE_APP_DIR=/home/victor/keystone
KEYSTONE_ADMIN_TOKEN=<paste a long random token here>
```

Make a token with:

```bash
openssl rand -hex 32
```

Copy the 64-character result into `KEYSTONE_ADMIN_TOKEN`. Keep it secret. The
admin update button in **Settings → Data & updates → Server admin** uses this
token. You can also skip the token: sign in with the server admin account (email
`faiersvictor@gmail.com` by default; set `KEYSTONE_ADMIN_EMAIL` in `.env` to use
another account) and the card works without one. The admin account must already
exist when the server starts; if you register it later, restart the server once
(`sudo systemctl restart keystone`). `.env` is ignored by Git and is not pushed.

If you want the same AI setup as your Windows server, copy the private
`ai.config.json` from your PC to the Debian server (run this on your PC, not in
the SSH session):

```bash
scp ai.config.json victor@192.168.1.118:/home/victor/keystone/ai.config.json
```

`ai.config.json` is also ignored by Git. Do not commit it or `.env`.

## 5. Start at boot with systemd

The runner `scripts/run-server.sh` starts the server, restarts it if it stops,
and waits while an update runs (`target/keystone-update.lock`). Start the runner
with a systemd service:

```bash
sudo tee /etc/systemd/system/keystone.service >/dev/null <<'EOF'
[Unit]
Description=Keystone web server
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
User=victor
WorkingDirectory=/home/victor/keystone
ExecStart=/usr/bin/bash /home/victor/keystone/scripts/run-server.sh
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
EOF
sudo systemctl daemon-reload
sudo systemctl enable --now keystone
sudo systemctl status keystone --no-pager
```

Check the server on the Debian machine:

```bash
curl http://127.0.0.1:3001/api/health
```

It should return JSON with `"status":"ok"` and the version number.

## 6. Open the site from other devices (HTTPS only)

The public site runs at `https://keystone.ddnsfree.com`. Put the server behind an HTTPS
reverse proxy (for example Caddy) that forwards to port 3001 and sends
`X-Forwarded-Proto: https`. Keep plain HTTP closed to the public; the server redirects
`http://keystone.ddnsfree.com` requests to HTTPS and sends strict security headers.

The website, the Windows app and the Android app always use
`https://keystone.ddnsfree.com`. There is no server address field in any app and no
plain HTTP support: users only enter their email and password, and work syncs through
that HTTPS server.

## 7. Update the server

### From the admin page (easiest)

On any device that can reach `http://192.168.1.118:3001`:

1. Open **Settings → Data & updates → Server admin**.
2. Sign in with the server admin account (or paste `KEYSTONE_ADMIN_TOKEN`) and
   press **Check for updates**.
3. Press **Update server** and confirm. The server pulls `main` from GitHub,
   backs up the database, rebuilds and restarts. The page reloads when the new
   version is ready.

### From SSH

```bash
ssh victor@192.168.1.118
cd /home/victor/keystone
npm run update
```

Check only, without updating:

```bash
bash scripts/update.sh --check
```

Do not edit files inside `/home/victor/keystone` by hand on the server. A
changed file makes the checkout "dirty" and blocks the automatic update. Push
changes to GitHub from your PC instead; the server pulls them.

## 8. Backups

The database (accounts, sessions and synced work) is in
`.keystone-data/keystone.db`. The server makes a backup on start and before each
update in `.keystone-data/backups/`. Make one by hand:

```bash
cd /home/victor/keystone
npm run backup
```

Forgot the admin account password? Give it a new one (at least 8 characters). The
server keeps running and all old sessions of the account are signed out:

```bash
cd /home/victor/keystone
npm run set-password -- --email faiersvictor@gmail.com
```

Copy a backup to your PC now and then (run on your PC):

```bash
scp 'victor@192.168.1.118:/home/victor/keystone/.keystone-data/backups/*.db' .
```

## 9. Useful checks

```bash
sudo systemctl status keystone --no-pager      # runner is active
sudo systemctl restart keystone                # restart the runner
journalctl -u keystone -n 50 --no-pager        # runner messages
curl http://127.0.0.1:3001/api/health          # server is up and its version
cat /home/victor/keystone/.keystone-data/update.log   # last update log
tail -n 50 /home/victor/keystone/.keystone-data/server.log
```

After a reboot, SSH in again and check `systemctl status keystone` and the
health URL. Both should work without manual steps.
