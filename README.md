# Evolog

A gamified habit tracker: your habits become stats, and your power grows with them.

*Versão em português mais abaixo.*

- **Backend:** REST API in Python with FastAPI, data validation with Pydantic, SQLite database (`evolog.db`, created on first run).
- **Frontend:** plain HTML, CSS and JavaScript in `static/`, served by the API itself. Installable on the iPhone as a PWA.

## Run it

Requires Python 3.11 or newer.

**macOS / Linux**

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
fastapi dev main.py
```

**Windows (PowerShell)**

```powershell
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
fastapi dev main.py
```

Open **http://127.0.0.1:8000**. The interactive API docs are at **http://127.0.0.1:8000/docs**.

## Open it on the iPhone (same Wi-Fi)

1. Start the API listening on your home network: `fastapi dev main.py --host 0.0.0.0`
2. Find your computer's local IP (on a Mac: System Settings → Wi-Fi → Details; it looks like `192.168.0.15`).
3. In Safari on the iPhone, open `http://YOUR-IP:8000`.
4. Optional: Share → **Add to Home Screen**, to open it like an app.

## How the code is organized

| File | What it does |
| --- | --- |
| `main.py` | API routes and Pydantic models (the shape of the data) |
| `regras.py` | Business rules as pure functions: stat calculation, decay, daily mission, warnings, streaks, phases |
| `conquistas.py` | The 18 achievements and how progress is measured for each |
| `db.py` | Database: tables and connection |
| `static/` | The screens: `index.html`, `style.css`, `app.js` |

The business rules live apart from the routes, so they can be read and tested without the API or the database.

## Main routes

| Method | Route | What it does |
| --- | --- | --- |
| GET | `/api/painel` | Everything the screens need: today's habits, stats, character, calendar, achievements |
| GET | `/api/conquistas` | Achievements with progress |
| POST | `/api/ponto-de-partida` | Saves the starting stats from the onboarding quiz |
| GET / POST | `/api/habitos` | Lists / creates habits |
| PUT / DELETE | `/api/habitos/{id}` | Edits / archives a habit (archived habits keep counting in past stats) |
| POST / DELETE | `/api/habitos/{id}/marcar` | Marks / unmarks a habit for the day |
| PUT | `/api/lembrete` | Daily reminder time |

## Test mode

Off by default. With it on, any date can be simulated with `?data=YYYY-MM-DD` (used by the "skip to tomorrow" button) and `DELETE /api/tudo` resets the app.

```bash
EVOLOG_MODO_TESTE=1 fastapi dev main.py
```

With test mode off, the API only accepts a date up to one day away from the server's date (the phone may be in another time zone), so nobody can mark a habit on any day through the URL.

## Not there yet

- Login: for now it is a single-user app
- Real push notifications (they need the app online over HTTPS)
- The evolving character

---

## Em português

App de hábitos gamificado: seus hábitos viram stats e o seu poder sobe com eles.

- **Back-end:** API REST em Python com FastAPI, validação com Pydantic e banco SQLite (`evolog.db`, criado sozinho na primeira vez).
- **Front-end:** HTML, CSS e JavaScript puros na pasta `static`, servidos pela própria API. Instalável no iPhone como PWA.

**Rodar no Mac:** crie o ambiente com `python3 -m venv .venv`, ative com `source .venv/bin/activate`, instale com `pip install -r requirements.txt` e rode `fastapi dev main.py`. Abra http://127.0.0.1:8000. A documentação da API fica em `/docs`.

**Modo de teste:** desligado por padrão. Ligue com `EVOLOG_MODO_TESTE=1 fastapi dev main.py` pra simular outros dias e liberar a rota que apaga tudo.
