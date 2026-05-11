# Deshbhar Exam — Setup Guide

## Required Environment Variables

Set these in Vercel Dashboard → Project Settings → Environment Variables
AND in your local .env.local file.

### MongoDB
MONGO_URI=
(Get from MongoDB Atlas → Connect → Drivers)

### Gemini AI Keys
GEMINI_API_KEY=
(Used for job processing agent)

GEMINI_API_KEY_RESULT=
(Used for result processing agent)

GEMINI_API_KEY_ADMITCARD=
(Used for admit card processing agent)

Note: You can use the same key for all three or separate keys.
Separate keys prevent rate limiting across agents.

### Authentication
JWT_SECRET=
(Generate: node -e "console.log(require('crypto').randomBytes(64).toString('hex'))")

### Email (OTP Verification)
EMAIL_NEXTCONNECTHUB=
(Your Gmail address)

PASSWORD_NEXTCONNECTHUB=
(Gmail App Password — NOT your Gmail password)
(Generate: Google Account → Security → 2FA → App Passwords)

### Cron Automation
CRON_SECRET=
(Generate: node -e "console.log(require('crypto').randomBytes(32).toString('hex'))")

CRON_URL=
(Format: https://your-project-name.vercel.app/api/cron/scrape)

### Environment
NODE_ENV=production

## GitHub Secrets Setup

Go to GitHub Repository → Settings → Secrets and Variables → Actions

Add these two secrets:
- CRON_SECRET (same value as your Vercel CRON_SECRET)
- CRON_URL (same value as your Vercel CRON_URL)

## How the Automation Works

1. GitHub Actions runs every 30 minutes
2. It sends GET request to /api/cron/scrape with Bearer token
3. Cron route verifies the token
4. Runs three pipelines in sequence:
   - Sarkari Job Pipeline
   - Sarkari Result Pipeline
   - Sarkari Admit Card Pipeline
5. Each pipeline:
   - Scrapes www.sarkariresult.com.cm
   - Finds new listings not in DB
   - Scrapes detail pages
   - Saves raw content to MongoDB
   - Sends to Gemini AI for structured extraction
   - Saves structured data to MongoDB
6. Frontend reads from MongoDB via API routes
7. Users see fresh data every 30 minutes

## Local Development

1. Copy .env.local.example to .env.local
2. Fill in all values
3. Run: npm run dev
4. To test scraper manually: node scripts/sarkari/testSarkariScraper.js
5. To test cron manually:
   curl -X GET -H "Authorization: Bearer YOUR_CRON_SECRET" http://localhost:3000/api/cron/scrape

## MongoDB Atlas Setup

1. Create free cluster at mongodb.com/atlas
2. Create database user with read/write permissions
3. Whitelist IP: 0.0.0.0/0 (allow all — needed for Vercel and GitHub Actions)
4. Get connection string and add to MONGO_URI
5. Database name will be auto-created as "deshbharexam"

