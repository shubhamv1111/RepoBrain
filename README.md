<img src="docs/brand/logo.svg" alt="" width="72" />

# RepoBrain

Understand any GitHub repository. Paste a link and get a summary, an architecture diagram, a map of how the files depend on each other, and a chat that answers questions with links to the exact lines of code.

## What it does

| Page | What you get |
| --- | --- |
| **Home** | Your repositories, and a field to add one |
| **Overview** | What the project is, which files to read first, and how the parts fit together |
| **Code** | A file browser that says what each file is for and what uses it |
| **Chat** | Answers about the code. Every citation opens the cited lines beside the answer |
| **Insights** | Which files depend on each other, possible issues with advice, and recent activity |
| **Settings** | Use the built-in AI, or your own OpenAI, Claude or Gemini key with any model |

It works without an account. Signing in with GitHub or Google keeps your repositories, conversations and API key (encrypted), and lets you add private repositories. With GitHub connected, your own repositories are listed on the home page, so you can pick one instead of pasting a link.

## Run it locally

You need Python 3.12+, Node.js 20+, Git and MongoDB (local or [Atlas](https://www.mongodb.com/atlas)).

**Backend**, in the first terminal:

```bash
cd backend
python -m venv venv
venv\Scripts\activate          # macOS and Linux: source venv/bin/activate
pip install -r requirements.txt
copy .env.example .env         # macOS and Linux: cp .env.example .env
uvicorn main:app --reload
```

**Frontend**, in a second terminal:

```bash
cd frontend
npm install
copy .env.example .env.local   # macOS and Linux: cp .env.example .env.local
npm run dev
```

Fill in the two env files (each value is explained inside), then open http://localhost:3000.

**Or with Docker**, after creating the same two env files:

```bash
docker compose up --build
```

## Project layout

```
backend/                  FastAPI
  main.py                 app setup
  config.py               settings from the environment
  security.py             who is calling, encryption of saved keys
  routers/                HTTP endpoints: repos, chat, insights, settings
  services/
    ingestion/            clone, split into chunks, run the indexing pipeline
    search/               keyword + semantic search
    analysis/             summary, dependency graph, issues, hotspots
    llm/                  AI providers and model selection
    answers.py            builds the prompt for a question
  tests/
frontend/                 Next.js
  app/                    pages
  components/             UI, grouped by page
  lib/                    API client, data hooks, types
docs/
  product-flow.md         what each screen is for and how they connect
  architecture.md         how it works inside, and why
```

## Tests

```bash
cd backend
pip install -r requirements-dev.txt
pytest                         # API tests need MongoDB on localhost and use a throwaway database

cd ../frontend
npm run lint
npm run build
```

## Deploying

- **Backend on Render:** `render.yaml` holds the setup. Fill in the secrets it lists.
- **Frontend on Vercel:** set the root directory to `frontend` and add the values from `frontend/.env.example`.
- `BACKEND_JWT_SECRET` must be the same on both. `FRONTEND_URL` on the backend must be the address of the frontend.

## Licence

MIT
