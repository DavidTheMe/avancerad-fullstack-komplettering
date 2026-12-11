# Komplettering – Avancerad fullstackutveckling

Fullstack-app (Express-API + React-frontend) med Docker, automatiserade tester, CI/CD via GitHub Actions, säkerhetsanalys med CodeQL och automatiskt genererad API-dokumentation. Uppgiftsbeskrivningen finns i [UPPGIFT.md](UPPGIFT.md).

## Driftsatt app

| Del | URL |
|---|---|
| Frontend | https://avancerad-fullstack-komplettering-1.onrender.com |
| API | https://avancerad-fullstack-komplettering-l616.onrender.com |
| Hälsokontroll | https://avancerad-fullstack-komplettering-l616.onrender.com/health |
| API-dokumentation | https://davidtheme.github.io/avancerad-fullstack-komplettering/ |

> Render free tier somnar efter inaktivitet – första anropet kan ta ~50 sekunder.

## Tjänster

| Tjänst | Mapp | Teknik | Port lokalt |
|---|---|---|---|
| `api` | [api/](api) | Node 22, Express | 3000 |
| `frontend` | [frontend/](frontend) | React + Vite, serveras av nginx | 8080 |

**Endpoints:** `GET /` (meddelande, cachas 30 s) och `GET /health` (returnerar 200).

I Docker anropar frontend API:et via nginx: webbläsaren anropar `/api/...` och nginx skickar vidare till `http://api:3000` (tjänstnamnet i Docker-nätverket). I molnet anropar frontend API:ets publika URL via miljövariabeln `VITE_API_URL`.

## Köra lokalt

### Med Docker (rekommenderat)

```bash
cp .env.example .env      # fyll i egna värden vid behov
docker compose up --build
```

- Frontend: http://localhost:8080
- API: http://localhost:3000 och http://localhost:3000/health

### Utan Docker

```bash
# Terminal 1 – API
cd api && npm install && npm start

# Terminal 2 – Frontend
cd frontend && npm install && npm run dev   # http://localhost:5173
```

### Tester och dokumentation

```bash
cd api && npm test          # Jest + supertest
cd frontend && npm test     # Vitest + React Testing Library
cd api && npm run docs      # genererar api/docs/openapi.json + Swagger UI
```

## CI/CD-pipeline

Fil: [.github/workflows/ci.yml](.github/workflows/ci.yml)

**Triggers:** push till `main`, pull request mot `main`, samt manuellt (`workflow_dispatch`).

| Jobb | Vad det gör | När |
|---|---|---|
| `test-and-build` | Checkout → Node 22 med npm-cache → `npm ci` (api + frontend) → `npm test` (båda) → `npm run build` → genererar OpenAPI → bygger båda Docker-images | Alltid |
| `codeql` | Säkerhetsanalys av JavaScript-koden med GitHub CodeQL | Alltid |
| `publish-docs` | Publicerar API-dokumentationen till GitHub Pages | Push eller manuell körning på `main`, efter `test-and-build` |
| `deploy` | Anropar Renders deploy hooks för API och frontend | Push eller manuell körning på `main`, **endast om** `test-and-build` och `codeql` lyckades. Aldrig vid pull request. |

Faller ett test blir `test-and-build` rött och `deploy` körs inte – inget deployas.

## Driftsättning (Render)

Både API och frontend körs på [Render](https://render.com). Auto-deploy är avstängt i Render så att det **bara** är pipelinen som deployar (efter gröna tester).

1. **API:** New → Web Service → koppla repot. Root Directory: `api`, Runtime: Docker, Health Check Path: `/health`. Miljövariabler: `CORS_ORIGIN` = frontend-URL:en (krävs – annars tillåts bara `http://localhost:5173`). Render sätter `PORT` själv.
2. **Frontend:** New → Static Site → samma repo. Root Directory: `frontend`, Build Command: `npm ci && npm run build`, Publish Directory: `dist`. Miljövariabel: `VITE_API_URL` = API:ets URL (t.ex. `https://<ditt-api-namn>.onrender.com`).
3. På båda tjänsterna: Settings → **Auto-Deploy: Off**, och kopiera **Deploy Hook**-URL:en.
4. I GitHub: Settings → Secrets and variables → Actions → lägg till `RENDER_API_DEPLOY_HOOK` och `RENDER_FRONTEND_DEPLOY_HOOK`.
5. I GitHub: Settings → Pages → Source: **GitHub Actions** (för API-dokumentationen).

Inga lösenord eller nycklar finns i koden – allt ligger i `.env` (ignoreras av Git), Render-miljövariabler eller GitHub Secrets.

## Loggning och felsökning

- API:et loggar vid start (`[START]`), varje request (metod, sökväg, statuskod, svarstid), fel (`[ERROR]` med stacktrace) och vid nedstängning (`[STOP]`).
- API:et lyssnar på `process.env.PORT` och `0.0.0.0` så att det fungerar i containrar och i molnet.
- **Lokalt:** `docker compose logs -f api`
- **Render:** öppna tjänsten → fliken **Logs** för live-loggar; **Events** visar varje deploy och om health checken (`/health`) misslyckades.
- **Pipeline:** GitHub → **Actions** → välj körningen → klicka på det röda steget för att se exakt vilket test eller kommando som föll.

## Prestanda

- **HTTP-cache:** `GET /` skickar `Cache-Control: public, max-age=30`, så webbläsaren återanvänder svaret i 30 sekunder istället för att anropa API:et igen. Byggda frontend-filer (med hash i filnamnet) cachas i ett år av nginx.
- **Workflow-cache:** `actions/setup-node` med `cache: npm` (bygger på `actions/cache`) återanvänder npm-cachen mellan körningar så att `npm ci` går snabbare.
- **Docker-lager:** Dockerfilerna kopierar `package*.json` före resten av koden, så att lagret med `npm ci` återanvänds när bara koden ändras.

## Säkerhet / AI-verktyg i pipelinen

**CodeQL** körs i jobbet `codeql` vid varje push och pull request. Det analyserar koden efter kända sårbarhetsmönster (t.ex. injection, osäker hantering av indata) och visar resultat under **Security → Code scanning**. Deploy väntar på att CodeQL-jobbet är klart.

## API-dokumentation

Routes dokumenteras med `@openapi`-kommentarer direkt i [api/app.js](api/app.js). `npm run docs` ([api/scripts/generate-openapi.js](api/scripts/generate-openapi.js)) använder `swagger-jsdoc` för att generera `openapi.json` och en Swagger UI-sida. Pipelinen kör scriptet vid varje push, sparar resultatet som artefakt och publicerar det till GitHub Pages när det är push till `main`.