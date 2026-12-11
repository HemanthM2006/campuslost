# Deploying CampusLost (Railway + MongoDB Atlas)

CampusLost runs as **one service**: in production the Express server also serves the
built React site, so the website and the API share one address and login cookies just work.

- **Railway** runs the Node.js server and keeps uploaded photos on a volume.
- **MongoDB Atlas** hosts the database (free M0 tier is enough).

The repo already contains everything Railway needs:

| File | Purpose |
|---|---|
| `railway.json` | Build `npm run build`, start `npm start`, health check `/api/health` |
| `package.json` | `build` installs server + client and builds the React app; `start` runs the server |

---

## 1. Put the code on GitHub

Use the **`campuslost` folder** as the repository root (the folder with `railway.json`).

```powershell
cd "C:\Users\Hemanth M\OneDrive\Desktop\React & Node Final Project\campuslost"
git init
git add .
git status
```

Check the `git status` list: **`server/.env` must not appear** (it holds your passwords;
`.gitignore` excludes it). Then:

```powershell
git commit -m "CampusLost"
```

Create an empty repository on github.com (no README), then follow GitHub's
"push an existing repository" commands it shows you (`git remote add origin ...`, `git push -u origin main`).

## 2. Create the database on MongoDB Atlas

1. Sign up at mongodb.com/atlas and create a free **M0** cluster.
2. **Database Access** → add a database user with a password (save it).
3. **Network Access** → add `0.0.0.0/0` (Railway does not have fixed IP addresses).
4. **Connect → Drivers** → copy the connection string. Put your password in it and add the
   database name `campuslost` before the `?`:

   ```
   mongodb+srv://USER:PASSWORD@cluster0.xxxxx.mongodb.net/campuslost?retryWrites=true&w=majority
   ```

## 3. Create the service on Railway

1. Sign up at railway.com with GitHub → **New Project → Deploy from GitHub repo** → pick your repo.
   Railway reads `railway.json` automatically.
2. Add a **Volume** to the service with mount path **`/data`** (keeps uploaded photos across restarts).
3. **Settings → Networking → Generate Domain**. You get an address like
   `https://campuslost-production.up.railway.app`.
4. **Variables** → add these:

| Variable | Value |
|---|---|
| `NODE_ENV` | `production` |
| `MONGO_URI` | your Atlas connection string from step 2 |
| `JWT_SECRET` | a long random value (see below) |
| `APP_URL` | your Railway address, e.g. `https://campuslost-production.up.railway.app` |
| `CLIENT_URL` | the same address as `APP_URL` |
| `TRUST_PROXY` | `1` |
| `UPLOADS_DIR` | `/data/uploads` |
| `MATCH_ENGINE` | `ml` (uses the trained model in `server/ml-model/`; `rules` switches back to the simple scorer) |
| `ADMIN_EMAIL` | the admin login email |
| `ADMIN_PASSWORD` | a **new, strong** password (not the one used locally) |

Generate `JWT_SECRET` with:

```powershell
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Do **not** set `PORT` (Railway provides it) or `ALLOW_LOCAL_DB`.

The trained model (about 25 MB) lives in `server/ml-model/` and must be committed with the code. It needs no GPU: on Railway it uses roughly 150 MB of extra memory and scores a new report in well under a second. If the folder is missing, the server logs a warning and falls back to `rules`.

Railway redeploys after you save the variables. When the deploy log shows
`CampusLost server listening on port ...`, open your address. `https://<your-address>/api/health`
should show `{"ok":true,"db":true}`.

## 4. Optional: load the demo data

The live site starts empty (only the admin account exists). To fill it with the demo reports,
run the seed **once from your own computer**, pointed at Atlas.

> **Warning:** the seed **deletes everything** in that database first, and it creates demo
> student accounts whose password is in the seed file, so anyone who reads the code can log
> in as them. Only do this for a demo, and only before real people start using the site.

```powershell
cd "C:\Users\Hemanth M\OneDrive\Desktop\React & Node Final Project\campuslost"
$env:MONGO_URI = "your Atlas connection string"
npm run seed
Remove-Item Env:MONGO_URI
```

## 5. Good to know

- **Password reset emails** are off until you set the `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`,
  `SMTP_PASS` and `MAIL_FROM` variables (for example a Gmail app password or Brevo SMTP).
  Everything else works without email.
- **Restrict sign-ups** to college emails with `ALLOWED_EMAIL_DOMAIN` (e.g. `atria.edu`).
- **Updating the site:** push new commits to GitHub; Railway rebuilds and redeploys automatically.
- **If a deploy fails,** open the deploy logs: a missing or invalid variable is reported by name
  (for example `MONGO_URI is required` or `JWT_SECRET must be at least 32 characters long`).
