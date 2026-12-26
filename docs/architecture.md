# How RepoBrain works

What the screens are for and how they connect is in [product-flow.md](product-flow.md). This page is about the machinery.

```mermaid
flowchart LR
    B["Browser"] --> N["Next.js frontend"]
    N -->|"sign-in"| O["GitHub / Google"]
    B -->|"REST and event streams"| F["FastAPI backend"]
    F --> G["GitHub"]
    F --> M[("MongoDB")]
    F --> C[("ChromaDB")]
    F --> L["Built-in AI, OpenAI, Claude or Gemini"]
```

## Indexing a repository

`services/ingestion/pipeline.py` runs these steps in the background:

1. **Check** the repository on GitHub: does it exist, is it private, is it too big?
2. **Clone** the last 50 commits and read the text files. Dependencies, build output, lock files, binaries and symlinks are skipped.
3. **Analyse** imports, issues, hotspots, languages and likely starting files. This is plain code, without AI.
4. **Save** the files to MongoDB. The repository is now ready, usually within 10 seconds.
5. **Then, without blocking anyone:** one AI request writes the summary, picks the files to read first and draws the diagram, and the semantic index is built.

The browser follows the status through `GET /api/repos/{id}/progress`, an event stream that always starts with the current state, so it can reconnect at any time.

MongoDB holds the source of truth. The keyword index lives in memory and the vector index in ChromaDB; both are rebuilt from MongoDB when they are missing, for example after a host wipes its disk.

## Answering a question

This is retrieval-augmented generation (RAG): find the relevant code first, then let the model answer from it.

1. **Search two ways.** Keyword search (BM25) finds exact names and splits `getUserName` into its words. Semantic search (all-MiniLM-L6-v2, run locally) finds code with a similar meaning. The two rankings are merged with reciprocal rank fusion. Tests, examples and docs count less, unless the question is about them.
2. **Build the prompt** (`services/answers.py`): repository facts, the start of the README, the best chunks with line numbers, recent commits if the question is about changes, and the last few messages.
3. **Stream the answer** as server-sent events: `sources`, many `token`, then `done` or `error`.
4. **Check citations.** The model cites as `[[path:12-30]]`. Citations of files that do not exist become plain text; the rest become links.

Files are split at functions and classes, and long classes at their methods, and the chunks of a file together cover all of it. If semantic search is off or not built yet, keyword search works alone.

## Choosing the AI model

`resolve_llm` in `services/llm/client.py` decides in this order: the choice sent with the request (visitors without an account), the user's saved settings, the built-in AI.

- The **built-in key** exists only in the backend environment. No endpoint returns it. Each visitor has a daily limit, and if one model is busy the next one is tried.
- **Saved keys** are encrypted with Fernet. The API only ever returns the last four characters.
- **Without an account**, a key stays in the tab's `sessionStorage` and is sent with each request. The backend uses it once and does not store or log it.

To add a provider, add an entry to `services/llm/providers.py`.

## Who is calling

Sign-in happens in Next.js (Auth.js). `/api/token` turns the session into a one-hour token signed with `BACKEND_JWT_SECRET`, and the backend verifies it. Visitors without an account get a random id, so their library and conversations are not mixed with anyone else's. When they sign in, `POST /api/library/claim` moves both to the account.

A public repository is indexed once and shared; `savedBy` on it lists whose library it is in. Private repositories and conversations are visible only to their owner; anyone else gets "not found". Access tokens typed in for a private repository are used for one clone and never stored.

Signing in with GitHub, or connecting it to a Google account, also gives access to the user's repositories (`GET /api/github/repos`). The GitHub token stays in the session: `frontend/lib/github-token.ts` encrypts it for the backend with a key derived from `BACKEND_JWT_SECRET` and bound to the user, and it travels inside the backend token. The browser only sees the encrypted form, and the database never holds it. Private repositories need GitHub's `repo` scope, which also allows writing, because OAuth apps have no read-only one; users can leave it out. A GitHub App with read-only permission would be the stricter alternative.

## Data in MongoDB

| Collection | Contents |
| --- | --- |
| `repos` | Details, status, summary, precomputed insights and recent commits |
| `files` | Path, language and content of every indexed file |
| `sessions` | Conversations, each with its owner |
| `user_settings` | Chosen provider, models and encrypted keys |
| `usage` | Daily count for the built-in AI, deleted automatically |

## Known limits

- Indexing jobs run inside the web process. That suits one server; several would need a job queue.
- The import graph covers Python, JavaScript and TypeScript.
- Issue checks are pattern-based and can be wrong in both directions.
- Repositories with more than 3,000 chunks use keyword search only.
