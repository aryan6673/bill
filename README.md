# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/drive/1GVWLFYw83mJ5F81HZWA1CFfD2JLvnX7n?showAssistant=true&showCode=true&showTreeView=true&showPreview=true&resourceKey=

## Run Locally

Prerequisites: Node.js (LTS), optional Vercel CLI if you want to use serverless endpoints locally.

### Option A: Quick (client key, less secure - dev only)
1. `npm install`
2. In `.env.local` add both:
   - `GEMINI_API_KEY=YOUR_KEY` (for serverless when deployed)
   - `VITE_GEMINI_API_KEY=YOUR_KEY` (temporary so the browser can call Gemini directly)
3. `npm run dev`
4. Use the app. Upload + chat hit Gemini directly. Remove `VITE_GEMINI_API_KEY` before committing.

### Option B: Secure (serverless functions)
1. `npm install -g vercel` (if not installed)
2. `npm install`
3. In `.env.local` set only: `GEMINI_API_KEY=YOUR_KEY` (NO VITE_ prefix)
4. `npm run dev:vercel` (runs `vercel dev` which serves `/api/*` functions)
5. Open the provided localhost URL (usually http://localhost:3000). Vite code + serverless endpoints work together.

If you run plain `npm run dev` WITHOUT `VITE_GEMINI_API_KEY`, the app will try hitting `/api/gemini-chat` and you'll see the not-found message because Vite alone doesn’t host `api/` serverless routes.

### Production (Vercel)
1. In Vercel project settings add `GEMINI_API_KEY` (no VITE_ prefix). Do NOT add `VITE_GEMINI_API_KEY`.
2. Deploy (or redeploy clearing cache). Functions live at `/api/gemini-extract` and `/api/gemini-chat`.
3. Test: open `/api/gemini-chat` in the browser; GET should return 405 (allowed methods) not 404.

### Troubleshooting
| Symptom | Cause | Fix |
|---------|-------|-----|
| AI chat endpoint not found | Using plain Vite without client key | Run `npm run dev:vercel` OR add temporary `VITE_GEMINI_API_KEY` |
| 500 GEMINI_API_KEY not configured | Missing env var in Vercel | Add `GEMINI_API_KEY` in Vercel settings & redeploy |
| JSON parse error on extract | Model returned extra text | Retry; consider logging raw output (enhancement TBD) |

Remove any exposed keys from git history and rotate them if previously committed.
