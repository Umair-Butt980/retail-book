# Deploying to Vercel (free tier)

The app runs on Vercel's Hobby plan with a free MongoDB Atlas cluster. Do the
database first — you need its connection string while importing the project.

> **Note on the Hobby plan:** Vercel's free tier is licensed for non-commercial
> use. Showing a customer a demo is fine; once a shop is actually trading on it,
> move the project to a Pro plan.

## 1. Create the database (MongoDB Atlas, free forever)

1. Sign up at <https://www.mongodb.com/cloud/atlas/register>.
2. Create a cluster — pick the **M0 Free** tier (512 MB, no card needed). Any
   region near your shop is fine.
3. **Database Access** → *Add New Database User*:
   - Username, e.g. `retailbook`
   - *Autogenerate Secure Password* → **copy it now**
   - Role: *Read and write to any database*
4. **Network Access** → *Add IP Address* → **Allow Access from Anywhere**
   (`0.0.0.0/0`). This is required: Vercel's free tier has no fixed IPs.
5. **Clusters → Connect → Drivers** and copy the connection string. It looks
   like:

   ```
   mongodb+srv://retailbook:<password>@cluster0.ab12cde.mongodb.net/?retryWrites=true&w=majority
   ```

   Replace `<password>` with the real password and insert the database name
   `retail-book` before the `?`:

   ```
   mongodb+srv://retailbook:YOURPASSWORD@cluster0.ab12cde.mongodb.net/retail-book?retryWrites=true&w=majority
   ```

   If the password contains `@ : / ? # [ ] %`, URL-encode those characters
   (`@` → `%40`), or regenerate a password without them.

## 2. Let Vercel see the repository

On Vercel's **New Project** screen the repo will not appear until GitHub grants
access:

1. Click **Configure GitHub App**.
2. On GitHub, under *Repository access*, choose **Only select repositories**,
   add **`retail-book`**, and **Save**. (*All repositories* works too.)
3. You land back on Vercel and `Umair-Butt980/retail-book` now appears in the
   list. Click **Import**.

## 3. Set the environment variables, then deploy

Before pressing Deploy, open **Environment Variables** and add:

| Name | Value |
| --- | --- |
| `MONGODB_URI` | the Atlas string from step 1 |
| `JWT_SECRET` | a long random string — `openssl rand -base64 32` |
| `NEXT_PUBLIC_CURRENCY` | `Rs` (or your symbol) |

Leave the framework preset, root directory and build command alone — Next.js is
detected automatically.

Press **Deploy** and wait for the build (about a minute).

## 4. Create the first login

The database is empty, so nobody can sign in yet. Seed it from your Mac,
pointing at Atlas instead of your local MongoDB:

```bash
cd ~/Desktop/goVisually/Personal-projects/retail-book

# admin login only
MONGODB_URI="mongodb+srv://…/retail-book?retryWrites=true&w=majority" npm run seed

# or, with sample products, vendors and two weeks of bills to demo
MONGODB_URI="mongodb+srv://…/retail-book?retryWrites=true&w=majority" npm run seed -- --demo
```

The variable on the command line wins over `.env.local`, so your local database
is untouched. The script prints the credentials it created — `admin / admin123`
by default, plus `staff / staff123` with `--demo`.

## 5. Open it and make it yours

1. Visit the Vercel URL and sign in as `admin`.
2. **Staff → admin → Edit** and change the password immediately.
3. **Shop settings** — set the shop name, logo initials, phone, address and bill
   footer. These appear on the sign-in screen, the header and every bill.

Then share the URL. It works on a phone browser; "Add to Home Screen" gives the
counter a full-screen, app-like shortcut.

## Redeploying

Every push to `main` deploys automatically. Environment variable changes need a
manual redeploy: **Deployments → ⋯ → Redeploy**.

## If something goes wrong

| Symptom | Cause |
| --- | --- |
| Pages load, but every action errors | `MONGODB_URI` wrong, or Atlas Network Access is not `0.0.0.0/0` |
| "JWT_SECRET is not set" | The variable is missing — add it and redeploy |
| "Incorrect username or password" | The database was never seeded (step 4) |
| Build succeeds, site 500s | Check **Logs** in the Vercel dashboard for the real error |

The build deliberately succeeds even when the database is unreachable, so a
green build does not by itself prove `MONGODB_URI` is correct — sign in to confirm.
