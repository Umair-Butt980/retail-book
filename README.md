# Retail Book

A point-of-sale and bookkeeping app for a single retail shop. Billing, inventory,
vendor credit ledger, daily expenses and a profit dashboard — built to be used
from the counter on a phone as comfortably as from a laptop.

Built with Next.js (App Router), MongoDB/Mongoose, Tailwind CSS and shadcn/ui.

## What it does

**Billing (POS)** — search an item by name or code, key the quantity, press
Enter. Adjust quantity and rate per line, apply a discount, and record what the
customer actually handed over: anything short of the total goes onto their
credit, and a returning customer's outstanding balance is carried onto the new
bill automatically, so one sheet shows this bill, what was owed before, what
was paid and what is left. Saving takes you straight to the printable bill and
opens the print dialog; it can also be downloaded as a PDF. Bills print at full
A5 size and run onto a second sheet when long — the totals are printed once, at
the very end. Admins can edit or delete a bill, and stock is corrected
automatically when they do.

**Inventory** — products with cost price, sale price, unit, category and a
low-stock alert level. Stock is adjusted automatically by sales and purchases,
and can be corrected by hand (damage, recounts) with the reason recorded. Every
change is kept as a stock movement.

**Vendors & credit ledger** — suppliers with an opening balance. Purchases on
credit increase what you owe; payments reduce it. Each vendor has a running-balance
statement you can print or export.

**Purchases** — record stock as it arrives, how much was paid on the spot, and
what went on credit. Receiving goods updates stock and the product's cost price.

**Expenses & day close** — log shop expenses as they happen or at closing time.
The day-close screen shows the full day statement (sales, cost of goods, gross
profit, expenses, net profit), compares expected cash against what you counted,
and locks the numbers in. A closed day can be reopened for late entries.

**Dashboard & reports** — today's sales, profit, expenses and cash in the
counter; sales/profit and expense charts; best sellers; vendor balances; low
stock. Reports produce a profit-and-loss statement for any date range, printable
or as PDF.

**Shop settings** — the owner sets the shop name, logo initials, phone, address
and bill footer from Settings → Shop. The logo is the shop's initials in a badge
(derived from the name, or set by hand), and it appears on the sign-in screen,
in the header and on every bill. The shop name is also printed as a diagonal
watermark behind each bill.

**The owner's own account** — a hidden super admin, created only from the
command line (`npm run superadmin`). It has full admin rights but never appears
in the Staff screen, and the staff endpoints answer "not found" for it even by
id, so the shop's own admins cannot see, edit or delete it.

**Two roles** — `admin` sees everything. `employee` can only record inventory,
make sales and print bills; the rest is blocked in both the UI and the API.

## Getting started

Requirements: Node 20+ and a local MongoDB.

```bash
git clone https://github.com/Umair-Butt980/retail-book.git
cd retail-book
npm install

cp .env.example .env.local
# then set JWT_SECRET to a long random string:
#   openssl rand -base64 32

npm run seed          # creates the first admin login
npm run dev           # http://localhost:3000
```

To explore with sample products, vendors and two weeks of bills:

```bash
npm run seed -- --demo
```

Seeding prints the credentials it created. By default that is `admin / admin123`
(and `staff / staff123` with `--demo`) — change the password from the Staff
screen before using this for real.

### Deploying

See [DEPLOYMENT.md](DEPLOYMENT.md) for a step-by-step Vercel + MongoDB Atlas
deployment on free tiers.

### Starting MongoDB locally

```bash
brew services start mongodb-community   # macOS
```

The app connects to `mongodb://127.0.0.1:27017/retail-book` unless `MONGODB_URI`
says otherwise, so an Atlas connection string works too.

### Configuration

| Variable | Purpose |
| --- | --- |
| `MONGODB_URI` | Database connection string |
| `JWT_SECRET` | Signs the auth cookie — required |
| `SEED_ADMIN_*` | Name, username and password for the seeded admin |
| `NEXT_PUBLIC_SHOP_NAME` | Starting shop name — after that, edit it in Settings → Shop |
| `NEXT_PUBLIC_SHOP_PHONE` / `_ADDRESS` | Starting phone and address, likewise |
| `NEXT_PUBLIC_CURRENCY` | Currency symbol, e.g. `Rs` |

The shop's name, initials, phone, address and bill footer live in the database
once seeded; the `NEXT_PUBLIC_SHOP_*` variables only provide the starting values.
Currency stays in the environment, since a shop does not change the money it takes.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server |
| `npm run build` / `npm start` | Production build and serve |
| `npm run seed` | Create the admin login (`-- --demo` adds sample data) |
| `npm run superadmin` | Create/reset the owner's hidden super-admin account |
| `npm run backfill:bills` | Record what was paid on bills written before part payment existed (run once) |
| `npm run typecheck` | TypeScript, no emit |
| `npm run lint` | ESLint |

## How it is put together

```
src/
  app/
    (app)/          screens behind the login — dashboard, pos, inventory, sales,
                    vendors, purchases, expenses, day-close, reports, users, settings
    api/            route handlers, one folder per resource
    login/          sign-in screen
  components/
    layout/         app shell and navigation
    shared/         page header, stat card, confirm dialog, product picker
    ui/             shadcn/ui primitives
  lib/              db connection, auth, api helpers, analytics, PDF, formatting
  models/           Mongoose schemas
  proxy.ts          route guard (session + role) at the edge
```

A few decisions worth knowing:

- **Money and profit.** Each sale line freezes the cost price at the moment of
  sale, so historical profit never shifts when a product is repriced. Profit is
  `(sale value − cost) − discount`; net profit subtracts shop expenses.
- **Balances are derived, not stored.** Vendor balances and daily totals are
  computed from purchases, payments, sales and expenses. Correcting an entry can
  never leave a stale balance behind. A customer owes everything ever billed to
  them less every rupee they have handed over — at the counter or afterwards —
  so it never matters which bill a payment was meant for. The previous balance
  printed on a bill is a frozen snapshot for the customer's benefit, and is
  never counted as sales.
- **Stock is never silently wrong.** Sales can't oversell, and editing or
  deleting a bill or purchase reverses the old quantities before applying the
  new ones. Every movement is logged with its reason.
- **Deletes protect history.** Products and vendors that already appear in bills
  or the ledger are archived rather than removed.
- **Days are local calendar days**, keyed as `YYYY-MM-DD`, so a single-store
  timezone never drifts.
- **The shop identity is one row.** A single-store app has exactly one identity,
  so settings live in a document with `_id: "shop"` rather than a keyed table.

## Licence

MIT
