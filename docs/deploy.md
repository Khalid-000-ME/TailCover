# Deploy

The website and the keeper share files in `data/`, so run both on one machine that stays on. A host without a lasting disk, such as Vercel, won't work.

1. Stop any other keeper that uses the same wallet. Two would open and settle the same markets twice.
2. Clone the repo and copy `.env.local` to the new folder. Set `NEXT_PUBLIC_SITE_URL` in it to the public address.
3. Copy `data/` from the machine that ran the keeper last. It records which markets are open.
4. Build, then start both programs under a process manager:

```bash
npm ci
npm run build
npx pm2 start "npm start -- -p 3111" --name tailcover-web
npx pm2 start "npm run keeper" --name tailcover-keeper
npx pm2 save
```

5. Point your domain or reverse proxy at port 3111.
6. Open `/api/health`. `keeperLagSeconds` should stay under 400.

The keeper writes to files that git tracks. Commit or stash `data/` before pulling.
