# RAYZO — AI-Powered Lung X-Ray Analysis with Blockchain Audit Layer

Chest X-ray → DenseNet-121 (Atelectasis / Effusion / Pneumonia / No Finding) → confidence + triage →
Grad-CAM, lung segmentation, rib edges → clinician note → SHA-256 → anchored on Solana.

This folder is the whole project, restored from the original three repositories:

| Folder | What it is | Original repo |
|---|---|---|
| `frontend/` | React 18 + Vite + Tailwind SPA (patient & doctor dashboards) | aviralVishwakarma/rayzo |
| `backend/` | Spring Boot 3 + Spring Security (JWT) + MongoDB REST API | zairithm/BIT-BUILDERS (`main` + `devOfAi` merged) |
| `ai-service/` | FastAPI + PyTorch inference service, trained weights in `models/best_model.pth` | zairithm/RAYZO |
| `solana-program/` | Anchor program `rayzo_auditlayer` (already deployed on devnet: `FcsZDye6x3AAWheYgvBrz7MKTzx637M4MiVugrykcAcb`) | zairithm/RAYZO |

```
React (Vercel/Render)  ──JWT──▶  Spring Boot (Render)  ──▶  MongoDB Atlas
                                      │        │
                                      │        └──signs submit_report──▶ Solana Devnet (Anchor program)
                                      ▼
                         FastAPI AI service (HF Spaces)
```

## What was changed while restoring

- **Backend:** the `devOfAi` branch (doctor features) merged into `main`. The AI call was a mock
  — it now calls the real AI service. Added SHA-256 report hashing, Solana anchoring
  and a real `verify-report` endpoint (patient: `GET /patient/verify-report`, doctor: `GET /doctor/verify-report/{reportId}`).
  A doctor can now only open or upload for **their own** patients (as the report states).
  Patient/doctor lists include `fullName`. Expired or bad JWTs give 403 instead of 500. Config comes from env vars.
  The backend itself signs the Solana `submit_report` transaction (package `blockchain`: Base58, Ed25519 keypair,
  JSON-RPC client) and reads the account back for verification. As in report section 3.10, a report is **only saved
  after its hash is on chain**: if anchoring fails, the upload fails and nothing is written (`BLOCKCHAIN_REQUIRED=true`).
- **AI service:** analysis only (no blockchain code, no wallet). If no Ollama is running, the clinician note uses any OpenAI-compatible API (e.g. Groq free tier) and falls back to a template note.
  Non-image uploads get a 400 error. Temp files are cleaned up. The crash in `/ask` (it called `speak`, which was never defined) is fixed.
- **Frontend:** the API URL comes from `VITE_API_URL`. The "Verify Report" button runs the real
  blockchain check instead of a 1.4 s animation, and links to Solana Explorer.
- Removed committed `node_modules`, Hardhat build output and a committed `.env` from the backend.

## Features (v2)

**Clinical workflow**
- **Doctor licence verification** — new doctors are `PENDING` until an admin approves them; patients only see verified doctors. Licence numbers are unique.
- **Draft → Sign & finalize** — a doctor saves drafts (`IN_REVIEW`), then signs. The signature (name, licence, time, diagnosis, notes) is hashed and sealed on Solana as a second record; a signed report is locked.
- **Multiple scans per patient** — full history with a trend chart of the four probabilities across scans; doctors can upload follow-ups.
- **Original X-ray stored** (MongoDB GridFS) and its SHA-256 is part of the report hash (`hashVersion 2`), so swapping the image is detected.
- **Input check** — the AI service rejects uploads that do not look like a chest X-ray (colour photos, screenshots, very flat images) with a clear message. It is a heuristic, not a classifier (`XRAY_CHECK=strict|warn|off`).
- **Grad-CAM on the original image** with a show/hide toggle and opacity slider; the heatmap is for the strongest disease class.
- **Plain-language explanation** in English and Hindi, plus a printable A4 report (Download PDF) with a QR code to a public **verify page** (`/verify/:reportId`) that shows authenticity only — no findings or patient name.
- **Admin panel** (`/admin`) — stats, reports per day, approve/reject doctors, users, and the blockchain retry queue.
- **In-app notifications** (new patient, new X-ray, report signed, licence approved…), optionally also by e-mail.

**Reliability & security**
- Strict anchoring by default (report saved only once on chain). With `BLOCKCHAIN_REQUIRED=false` reports are saved as `PENDING` and a background job retries the seal; the UI shows "queued", never a false "tampered".
- Access token 30 min + refresh token 7 days (rotated on every use, revoked on logout); the frontend renews silently and sends you to login with a message only when the session really ended.
- Password rules (8–72 chars, letter + digit, not your e-mail name), optional e-mail confirmation, rate limits on login (5 wrong passwords per e-mail / 15 min), register, upload and the public verify page.
- CORS limited to `CORS_ORIGINS`; JSON errors with proper 400/401/403/404/413/429 codes.
- Triage score clamped to 0–1 (fixes the UT-04 test case from the report).
- Frontend: every page is lazy-loaded, images are WebP (lungs 2.6 MB → 145 KB), a banner explains when the free server is waking up.

### Tests
```bash
cd backend && mvnw test                          # hashing, password policy, rate limiter, Solana encoding (+ full context if MONGODB_URI is set)
cd ai-service && pip install -r requirements-dev.txt && pytest
cd frontend && npm test                          # explanation text, password rules, API helpers
```

### Main endpoints
| Who | Endpoint |
|---|---|
| anyone | `POST /auth/register`, `/auth/log-in`, `/auth/refresh`, `/auth/logout`, `GET /auth/verify-email`, `GET /public/verify/{id}`, `GET /public/health` |
| patient | `GET /patient/get-all-doctor`, `POST /patient/select-doctor/{id}`, `POST /patient/upload-xray`, `GET /patient/my-reports`, `/patient/report/{id}`, `/patient/report/{id}/image`, `/patient/verify-report/{id}` |
| doctor | `GET /doctor/queue`, `/doctor/{patientId}/reports`, `/doctor/report/{id}`, `/doctor/report/{id}/image`, `POST /doctor/{patientId}/upload-patient-xray`, `PUT /doctor/update-report/{id}`, `POST /doctor/report/{id}/sign`, `GET /doctor/verify-report/{id}` |
| admin | `GET /admin/stats`, `/admin/doctors?status=PENDING`, `POST /admin/doctors/{id}/approve` · `/reject`, `GET /admin/users`, `POST /admin/anchor-queue/retry` |
| all logged in | `GET /notifications`, `/notifications/unread-count`, `POST /notifications/{id}/read`, `/notifications/read-all` |

Full list in Swagger: `/swagger-ui.html`.

### Known limits
- The chest-X-ray check is a set of image heuristics; an unusual photo can pass, an unusual X-ray can be flagged.
- E-mail needs SMTP credentials (`SPRING_MAIL_*`, `MAIL_FROM`); without them notifications are in-app only and e-mail confirmation is skipped. WhatsApp/SMS is not built (needs Twilio or Meta).
- Rate limits are kept in memory — fine for one backend instance, not for several.
- Existing reports created before v2 have no stored image; they show the old Grad-CAM picture and verify with hash v1.

---

## Run locally

Needs: Python 3.11+, Java 17+, Node 18+, a MongoDB (Atlas free cluster or local).

```bash
# 1) AI service  → http://localhost:8000
cd ai-service
python -m venv venv && venv\Scripts\activate      # mac/linux: source venv/bin/activate
pip install torch torchvision --index-url https://download.pytorch.org/whl/cpu
pip install -r requirements.txt
uvicorn app:app --port 8000

# 2) Backend  → http://localhost:8080  (Swagger UI at /swagger-ui.html)
cd backend
set MONGODB_URI=mongodb+srv://...      # PowerShell: $env:MONGODB_URI="..."
set JWT_SECRET=some-long-random-secret-at-least-32-characters
set AI_URL=http://localhost:8000
set SOLANA_PRIVATE_KEY=[12,34,...]     # devnet wallet (id.json contents)
# no wallet yet? set BLOCKCHAIN_REQUIRED=false (reports saved as PENDING, sealed later)
set ADMIN_EMAIL=admin@example.com      # admin panel account, created at startup
set ADMIN_PASSWORD=choose-a-strong-1
mvnw spring-boot:run

# 3) Frontend → http://localhost:5173
cd frontend
npm install
npm run dev            # uses http://localhost:8080 unless VITE_API_URL is set
```

Optional: `ollama pull mistral && ollama serve` for the original Mistral clinician notes.

---

## Deploy (all free tiers)

### 1. MongoDB Atlas
Create a free M0 cluster → Database Access: add a user → Network Access: allow `0.0.0.0/0` →
copy the connection string (`mongodb+srv://user:pass@cluster.../`). That is `MONGODB_URI`.

### 2. AI service → Hugging Face Spaces (Docker, 16 GB RAM free)
1. huggingface.co → New Space → SDK **Docker** (blank) → name e.g. `rayzo-ai`.
2. Upload everything inside `ai-service/` (including `models/best_model.pth` — the web uploader handles the 28 MB file).
3. Add this to the top of the Space's `README.md`:
   ```
   ---
   title: rayzo-ai
   sdk: docker
   app_port: 7860
   ---
   ```
4. Space → Settings → **Variables and secrets**:
   | Name | Value |
   |---|---|
   | `USE_OLLAMA` | `false` |
   | `LLM_API_URL` / `LLM_API_KEY` / `LLM_MODEL` | optional, e.g. `https://api.groq.com/openai/v1/chat/completions`, your Groq key, `llama-3.1-8b-instant` |
5. URL becomes `https://<user>-rayzo-ai.hf.space` → open `/health` to check.

### Solana wallet (for the backend)
The wallet that originally deployed the program (`EGp8RXWDEwDsjRM5JGT87XkVoASSvUHUoNh441c9QAux`) still has about 1.1 devnet SOL.
If you still have its `id.json` (probably in WSL at `~/.config/solana/id.json`), use it. Otherwise make a new wallet and get
free devnet SOL from https://faucet.solana.com. Each report costs about 0.002 SOL of rent.

### 3. Backend + frontend → Render
Push this folder to a GitHub repo → Render → **New → Blueprint** → pick the repo (it reads `render.yaml`).
Fill in:
- `rayzo-backend`: `MONGODB_URI`, `AI_URL` (the HF Space URL), `SOLANA_PRIVATE_KEY` (the JSON array from `id.json`),
  `CORS_ORIGINS` and `FRONTEND_URL` (the frontend URL), `ADMIN_EMAIL` + `ADMIN_PASSWORD`
- `rayzo-frontend`: `VITE_API_URL` = the backend URL, e.g. `https://rayzo-backend.onrender.com`

(Or put the frontend on Vercel instead: Root Directory `frontend`, env `VITE_API_URL`; `vercel.json` handles routing.)

Free Render services sleep after 15 min — the first request after that takes about 50 s. The frontend shows a
"server is waking up" banner. To avoid it, the included GitHub Action `.github/workflows/keep-warm.yml` pings both
services every 10 minutes: set repository variables `BACKEND_URL` and `AI_URL` (Settings → Secrets and variables → Actions → Variables).

### Environment variables reference

| Service | Variable | Default |
|---|---|---|
| backend | `MONGODB_URI` | — (required) |
| backend | `JWT_SECRET` | — (required, ≥ 32 chars) |
| backend | `AI_URL` | `http://localhost:8000` |
| backend | `SOLANA_PRIVATE_KEY` | empty (JSON array or Base58 secret key) |
| backend | `SOLANA_RPC_URL` | `https://api.devnet.solana.com` |
| backend | `SOLANA_PROGRAM_ID` | `FcsZDye6x3AAWheYgvBrz7MKTzx637M4MiVugrykcAcb` |
| backend | `BLOCKCHAIN_ENABLED` | `true` (false = skip anchoring completely) |
| backend | `BLOCKCHAIN_REQUIRED` | `true` (upload fails if the hash can't be anchored; false = save as PENDING and retry) |
| backend | `BLOCKCHAIN_RETRY_INTERVAL_MS` / `BLOCKCHAIN_RETRY_MAX_ATTEMPTS` | `60000` / `30` |
| backend | `CORS_ORIGINS` | `http://localhost:5173,…` (comma separated, wildcards like `https://*.vercel.app` allowed) |
| backend | `FRONTEND_URL` | `http://localhost:5173` (links in e-mails) |
| backend | `ADMIN_EMAIL` / `ADMIN_PASSWORD` / `ADMIN_NAME` | empty (no admin account) |
| backend | `DOCTOR_AUTO_APPROVE` | `false` |
| backend | `JWT_EXPIRATION` / `JWT_REFRESH_EXPIRATION` | `1800000` (30 min) / `604800000` (7 days) |
| backend | `MAIL_FROM`, `SPRING_MAIL_HOST/PORT/USERNAME/PASSWORD` | empty (e-mail off) |
| backend | `RATE_LIMIT_LOGIN_PER_IP` / `RATE_LIMIT_FAILED_LOGIN` / `RATE_LIMIT_REGISTER_PER_IP` / `RATE_LIMIT_UPLOAD_PER_USER` / `RATE_LIMIT_PUBLIC_PER_IP` | `20` / `5` / `10` / `15` / `60` |
| ai-service | `XRAY_CHECK` | `strict` (`warn` = only warn, `off`) |
| ai-service | `USE_OLLAMA` / `OLLAMA_URL` / `OLLAMA_MODEL` | `true` / `http://localhost:11434` / `mistral` |
| ai-service | `LLM_API_URL` / `LLM_API_KEY` / `LLM_MODEL` | empty |
| frontend | `VITE_API_URL` | `http://localhost:8080` |

> Academic prototype. AI-generated analysis — final diagnosis must be made by a licensed medical professional.
