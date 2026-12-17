![AI Movie Suggestion by chocolat5](./public/thumb.png)

## What to Watch: AI Movie Suggestion

AI integrated Movie suggestion application.  
Generate 4 - 6 movies based on your interests and taste.

## Demo

You can try this locally.<br />
It requires [Anthropic API key](https://console.anthropic.com/) and [TMDB Access Token](https://developer.themoviedb.org/docs/getting-started).

## Features

- Pick up to 5 favorite movies from TMDB search, and AI suggests movies based on your taste
- Integrated TMDB API for accurate suggestions and user friendly UI
- Enhanced, card-based results with detailed insights and direct access to trailers

## Getting Started (Locally)

```bash
# Clone this repo
git clone git@github.com:<YOUR_ID>/ai-movie-suggestion.git <PROJECT_NAME>

# Move to the appropriate directory
cd <PROJECT_NAME>

# Install packages
pnpm install

# Run the project and see http://localhost:5173/
## run frontend locally
pnpm dev

## run backend locally
pnpm dev:api
```

`pnpm dev:api` also saves a record of each recommendation request to `logs/runs.jsonl` (gitignored).

## Run Viewer (evaluation, dev only)

Open http://localhost:5173/eval.html while `pnpm dev` is running.

- Shows each run in `logs/runs.jsonl` as one card, newest first
- Grade each recommended movie: ◯ (matches the expectation) / × (does not) / - (cannot judge)
- Add tags and notes per run. Pass rate = ◯ ÷ (◯ + ×), per run, overall, and per tag
- Grades are saved to `logs/grades.json` (gitignored) through a small API in the Vite dev server (`scripts/evalApiPlugin.ts`). `logs/runs.jsonl` is never changed
- Evaluation rules: [`src/eval/rules.md`](./src/eval/rules.md) (also shown on the page)
- To import grades written in the old markdown file: `node scripts/importGrades.mjs <path/to/prompt-result-v2.md>`

## What You Need

- Node.js (Vite requires Node.js version 20.19+, 22.12+)
- pnpm 12+
- [Anthropic API key](https://console.anthropic.com/)
- [TMDB Access Token](https://developer.themoviedb.org/docs/getting-started)

## Environment Setup

Create `.dev.vars` in the project folder.

```
ANTHROPIC_API_KEY=your_anthropic_api_key_here
TMDB_ACCESS_TOKEN=your_tmdb_access_token_here
```

Copy `wrangler.toml.example` to `wrangler.toml`.

Note: `.dev.vars` and `wrangler.toml` are gitignored for security (may contain secrets in production).

## Tech stack

**Frontend**

- Vite
- TypeScript
- React
- Emotion

**Backend**

- Hono (Backend)
- Anthropic Claude API
- TMDB API

**Tools**

- ESLint
- Prettier

### Backend

## Author

[@chocolat5](https://github.com/chocolat5)

## License

[The MIT License](https://opensource.org/licenses/MIT).
