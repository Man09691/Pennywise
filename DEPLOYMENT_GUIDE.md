# Pennywise Free Deployment Guide & System Limits

## 1. GitHub Safety
- `.gitignore` excludes `node_modules/`, `.env`, `dist/`, `build/`, and `ProjectDetails`.
- Verified via `git ls-files` that no `.env` file or secret is tracked.
- Frontend uses `VITE_API_URL` (public backend URL only, no secret keys).

## 2. MongoDB Atlas Setup
- **Database User**: Create a dedicated user with role `readWrite` scoped strictly to the `pennywise` database and a strong generated password.
- **Network Access**: Allow `0.0.0.0/0`.
  - **Tradeoff**: Render Free Tier uses dynamic outbound IPs that change across deploys and restarts, so IP allowlisting cannot be pinned to a static Render IP. Risk is mitigated by using a strong dedicated DB password, database-scoped `readWrite` permissions on `pennywise` only, TLS (`ssl=true`), and keeping `MONGO_URI` in Render environment variables only.

## 3. Render Web Service (Backend + MCP Stdio Child Process)
- **Root Directory**: `backend`
- **Build Command**: `npm install` (runs `postinstall` to also install `../mcp-server` production dependencies)
- **Start Command**: `node server.js` (or `npm start`)
- **Environment Variables** (set in Render Dashboard):
  - `NODE_ENV=production`
  - `MONGO_URI`
  - `JWT_SECRET` (generate with `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`)
  - `INTERNAL_API_KEY` (generate with `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`)
  - `CORS_ORIGIN` (exact Vercel URL without trailing slash, e.g. `https://pennywise.vercel.app`)
  - `LLM_ORDER=groq,gemini`
  - `GROQ_API_KEY`
  - `GROQ_MODEL` (current active Groq model, e.g. `llama-3.1-8b-instant`)
  - `GEMINI_API_KEY` (free tier only; never enable billing)
  - `GEMINI_MODEL` (current active Gemini model, e.g. `gemini-2.5-flash`)

## 4. Vercel Deployment (Frontend)
- **Root Directory**: `frontend`
- **Framework Preset**: `Vite`
- **Build Command**: `npm run build`
- **Output Directory**: `dist`
- **SPA Routing**: Configured in `frontend/vercel.json`
- **Environment Variables**:
  - `VITE_API_URL` (exact Render URL without trailing slash, e.g. `https://pennywise-api.onrender.com`)
- After first Vercel deploy, copy the exact Vercel URL into Render `CORS_ORIGIN` and redeploy the Render backend.

## 5. System Limits (For Professor)
- **Idle Sleep**: Render Free Tier backend sleeps after **15 minutes** of inactivity.
- **Cold-Start Wake**: Waking from sleep takes **~1 minute**; the frontend pings `/health` on load and displays `"Waking up the server, about 1 minute"` until ready.
- **Chat Rate Limit**: **6 chat requests per user per minute** (`key = req.user.id`, HTTP `429` above limit).
- **Daily LLM Cap**: **300 LLM calls per day** self-limit in `backend/services/llm/index.js`.
- **Fast Path**: Common queries (`hi`, `top categories`, `last N transactions`, `is mahine kitna kharcha`, `balance`, `<category> pe kitna`) execute with **0 LLM calls**.
