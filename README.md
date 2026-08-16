# Warehouse Management System

Monorepo for a warehouse management application: **Django REST API** + **React frontend** + **Oracle Database**.

## Stack

| Layer | Tech |
|-------|------|
| Frontend | React 19, React Router, Tailwind CSS, Ant Design, Axios |
| Backend | Django 6, Django REST Framework, Oracle (`oracledb`) |
| Database | Oracle Database Free 23 (`gvenzl/oracle-free`) |
| Dev runtime | Docker Compose |

## Repository layout

```
warehouse_management/
├── backend/          # Django API
│   ├── apps/         # users, catalog, outlets, inventory, sales, finance, targets, tdda, compat
│   ├── config/       # settings, urls, wsgi/asgi
│   ├── config.yml    # local secrets (gitignored — copy from config.yml.example)
│   └── manage.py
├── frontend/         # React SPA (Create React App)
│   └── src/
├── docker-compose.yml
└── README.md
```

## Quick start (Docker)

**Requirements:** Docker and Docker Compose.

```bash
# 1. Configure secrets
cp backend/config.yml.example backend/config.yml
# Edit backend/config.yml — at minimum set django.secret_key

# 2. Align Oracle credentials in docker-compose.yml with backend/config.yml:
#    oracle.user / oracle.password  ↔  APP_USER / APP_USER_PASSWORD

# 3. Start the full stack
docker compose up --build
```

First Oracle startup can take several minutes. Wait until the `oracle` service is **healthy**.

| Service | URL |
|---------|-----|
| Frontend | http://localhost:3000 |
| Backend API | http://localhost:5000 |
| Oracle | `localhost:1521` (service `FREEPDB1`) |

The backend container runs migrations automatically on start.

### Seed demo data

```bash
docker compose exec backend python manage.py seed_demo --force
```

| Role | Email | Password |
|------|-------|----------|
| Admin | `admin@gmail.com` | `admin` |
| SOM / RSM / ASM | e.g. `faisal.rahman@wms-demo.local` | `demo123` |
| WH / SO | e.g. `karim@wms-demo.local`, `rafi@wms-demo.local` | `demo123` |

Hierarchy: **SOM** → **RSM** (North/South) → **ASM** (per zone) → **WH** + **SO** at each warehouse.

## Configuration

All backend secrets live in **`backend/config.yml`** (YAML, not `.env`):

```yaml
django:
  secret_key: change-me

oracle:
  user: warehouse_app
  password: ChangeMeApp_123
  connection_string: localhost:1521/FREEPDB1   # host dev only
  pool:
    min: 1
    max: 10
```

- **Docker:** `ORACLE_CONNECTION_STRING` is set to `oracle:1521/FREEPDB1` in `docker-compose.yml`.
- **Oracle container init:** `APP_USER` / `APP_USER_PASSWORD` in compose must match `oracle.user` / `oracle.password` in `config.yml`.
- **Production:** set `django.allowed_hosts` and `django.cors_allowed_origins` in `config.yml`; use `config.settings.production`.

Copy `backend/config.yml.example` as a template — it is tracked in git; `config.yml` is not.

## Local development (without Docker)

### Backend

```bash
cd backend
python -m venv venv
source venv/bin/activate
pip install -r requirements.txt
cp config.yml.example config.yml   # edit as needed

# Oracle must be reachable at config.yml connection_string (e.g. compose oracle only)
python manage.py migrate
python manage.py runserver 0.0.0.0:5000
```

### Frontend

```bash
cd frontend
npm install
npm start    # http://localhost:3000 — proxies API to :5000 via setupProxy.js
```

In dev, the React dev server proxies API requests to Django on port **5000** (`frontend/src/setupProxy.js`).

## Backend overview

- **REST API** under standard Django apps; legacy Node-compatible routes in `apps/compat/`.
- **Auth:** token + session; login field is `phone_number` (demo users use email addresses).
- **Settings:** `config.settings.local` (dev) / `config.settings.production` (prod).
- **Useful commands:**

```bash
python manage.py migrate
python manage.py seed_demo [--force]
python manage.py createsuperuser
```

## Frontend overview

- **Create React App** with React Router.
- **API client:** `frontend/src/api/setupAxios.js` — same-origin in dev (proxy), `REACT_APP_API_URL` in production builds.
- **UI:** Tailwind + Ant Design + Lucide icons; admin and field-user flows under `src/Pages/`.

## Docker services

| Service | Port | Notes |
|---------|------|-------|
| `frontend` | 3000 | CRA dev server; hot reload with volume mounts |
| `backend` | 5000 | Django dev server; runs `migrate` on start |
| `oracle` | 1521 | Persistent volume `oracle-data` |

```bash
docker compose up -d          # detached
docker compose logs -f backend
docker compose down           # stop
docker compose down -v        # stop and remove Oracle data
```

## Git

Single repo — root `.gitignore` covers both projects. Do not commit:

- `backend/config.yml`
- `backend/venv/`, `frontend/node_modules/`
- `backend/media/`, `backend/staticfiles/`, `frontend/build/`

## License

Private / internal — add license terms as needed.
