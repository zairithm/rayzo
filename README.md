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
# no wallet yet? set BLOCKCHAIN_REQUIRED=false (reports saved without anchoring)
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
- `rayzo-backend`: `MONGODB_URI`, `AI_URL` (the HF Space URL), `SOLANA_PRIVATE_KEY` (the JSON array from `id.json`)
- `rayzo-frontend`: `VITE_API_URL` = the backend URL, e.g. `https://rayzo-backend.onrender.com`

(Or put the frontend on Vercel instead: Root Directory `frontend`, env `VITE_API_URL`; `vercel.json` handles routing.)

Free Render services sleep after 15 min — the first request after that takes about 50 s.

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
| backend | `BLOCKCHAIN_REQUIRED` | `true` (upload fails if the hash can't be anchored; false = save anyway, log a warning) |
| ai-service | `USE_OLLAMA` / `OLLAMA_URL` / `OLLAMA_MODEL` | `true` / `http://localhost:11434` / `mistral` |
| ai-service | `LLM_API_URL` / `LLM_API_KEY` / `LLM_MODEL` | empty |
| frontend | `VITE_API_URL` | `http://localhost:8080` |

> Academic prototype. AI-generated analysis — final diagnosis must be made by a licensed medical professional.
