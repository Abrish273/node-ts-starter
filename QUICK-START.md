# Quick Start Guide

**Production-Ready TypeScript API Starter**

This guide will help you get the API up and running in under 5 minutes.

---

## Prerequisites

- **Node.js** `>=20.19.0 <21.0.0`
- **PostgreSQL** 18+ (or Docker)
- **npm** (comes with Node.js)

---

## Installation & Setup

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment

Copy the example environment file:

```bash
cp .env.example .env
```

Edit `.env` with your settings (defaults work for local development):

```env
# Server
NODE_ENV=development
PORT=3000
HOST=127.0.0.1

# Security (CHANGE IN PRODUCTION!)
JWT_SECRET=dev-only-synthetic-jwt-secret-change-me-32chars

# Database
DATABASE_URL=postgres://postgres:postgres_dev_only@127.0.0.1:5432/api_starter
```

### 3. Start PostgreSQL

**Option A: Using Docker (Recommended)**
```bash
docker compose up -d
```

**Option B: Local PostgreSQL**
Ensure PostgreSQL is running and create the database:
```bash
createdb api_starter
```

### 4. Run Database Migrations

```bash
npm run db:migrate
```

### 5. Seed Test Data

```bash
npm run db:seed
```

This creates three test users:
- **Admin**: `admin@example.com` / `AdminPass123!`
- **Editor**: `editor@example.com` / `EditorPass123!`
- **Viewer**: `viewer@example.com` / `ViewerPass123!`

---

## Development

### Start Development Server

```bash
npm run dev
```

The server will start at `http://127.0.0.1:3000` with auto-reload on file changes.

### Build for Production

```bash
npm run build
```

Compiles TypeScript to JavaScript in the `dist/` folder.

### Start Production Server

```bash
npm run build
npm run start:prod
```

---

## Testing the API

### 1. Health Check

```bash
curl http://127.0.0.1:3000/health
```

**Expected Response:**
```json
{
  "status": "ok",
  "service": "nodejs-api-starter",
  "database": { "status": "up" },
  "timestamp": "2024-12-01T12:00:00.000Z"
}
```

### 2. Login

```bash
curl -X POST http://127.0.0.1:3000/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "editor@example.com",
    "password": "EditorPass123!"
  }'
```

**Expected Response:**
```json
{
  "accessToken": "eyJhbGc...",
  "refreshToken": "abc123...",
  "tokenType": "Bearer",
  "expiresIn": 900,
  "user": {
    "id": "uuid",
    "email": "editor@example.com",
    "role": "editor",
    "permissions": ["resources:read", "resources:write"]
  }
}
```

Save the `accessToken` for authenticated requests.

### 3. Create a Resource (Authenticated)

```bash
# Replace YOUR_ACCESS_TOKEN with the token from login
curl -X POST http://127.0.0.1:3000/resources \
  -H "Authorization: Bearer YOUR_ACCESS_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "title": "My First Resource",
    "description": "Testing the API",
    "status": "active"
  }'
```

**Expected Response:**
```json
{
  "data": {
    "id": "uuid",
    "title": "My First Resource",
    "description": "Testing the API",
    "status": "active",
    "createdBy": "uuid",
    "createdAt": "2024-12-01T12:00:00.000Z",
    "updatedAt": "2024-12-01T12:00:00.000Z"
  }
}
```

### 4. List Resources

```bash
curl http://127.0.0.1:3000/resources \
  -H "Authorization: Bearer YOUR_ACCESS_TOKEN"
```

**Expected Response:**
```json
{
  "data": [
    {
      "id": "uuid",
      "title": "My First Resource",
      "description": "Testing the API",
      "status": "active",
      "createdBy": "uuid",
      "createdAt": "2024-12-01T12:00:00.000Z",
      "updatedAt": "2024-12-01T12:00:00.000Z"
    }
  ],
  "meta": { "count": 1 }
}
```

---

## Available Scripts

| Script | Description |
|--------|-------------|
| `npm run dev` | Start development server with auto-reload |
| `npm run build` | Build production bundle |
| `npm start` | Start production server (requires build) |
| `npm test` | Run all tests |
| `npm run typecheck` | Run TypeScript type checking |
| `npm run lint` | Run ESLint |
| `npm run lint:fix` | Auto-fix ESLint issues |
| `npm run format` | Format code with Prettier |
| `npm run format:check` | Check code formatting |
| `npm run check` | Run typecheck + lint + format check |
| `npm run db:migrate` | Run database migrations |
| `npm run db:seed` | Seed test data |
| `npm run clean` | Remove build artifacts |

---

## Project Structure

```
.
├── src/
│   ├── app.ts                 # Express app setup
│   ├── server.ts              # HTTP server entry point
│   ├── config/
│   │   └── env.ts             # Environment configuration
│   ├── controllers/           # HTTP request handlers
│   ├── middleware/            # Express middleware
│   │   ├── auth.ts            # JWT authentication
│   │   ├── rbac.ts            # Role-based access control
│   │   ├── rateLimit.ts       # Rate limiting
│   │   └── ...
│   ├── services/              # Business logic
│   ├── repositories/          # Data access layer
│   ├── routes/                # Route definitions
│   ├── validators/            # Input validation schemas
│   ├── utils/                 # Utility functions
│   └── types/                 # TypeScript type definitions
├── dist/                      # Compiled JavaScript (build output)
├── tests/                     # Test files
├── docs/                      # Documentation
├── .env                       # Environment variables (create from .env.example)
├── tsconfig.json             # TypeScript configuration
└── package.json              # Project dependencies and scripts
```

---

## API Endpoints

### Public Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/health` | Health check |
| `POST` | `/auth/login` | User login |
| `POST` | `/auth/refresh` | Refresh access token |
| `POST` | `/auth/logout` | Logout (revoke refresh token) |

### Protected Endpoints (Require Authentication)

| Method | Endpoint | Permission Required | Description |
|--------|----------|---------------------|-------------|
| `GET` | `/resources` | `resources:read` | List resources |
| `POST` | `/resources` | `resources:write` | Create resource |

---

## Role-Based Access Control

The API uses deny-by-default RBAC:

| Role | Permissions |
|------|-------------|
| **admin** | `resources:read`, `resources:write` |
| **editor** | `resources:read`, `resources:write` |
| **viewer** | `resources:read` |

---

## Common Issues

### Database Connection Error

**Error:** `Error closing database pool`

**Solution:** Ensure PostgreSQL is running and `DATABASE_URL` in `.env` is correct.

```bash
# Check if PostgreSQL is running
docker compose ps
# or
pg_isready
```

### Port Already in Use

**Error:** `EADDRINUSE: address already in use`

**Solution:** Change the `PORT` in `.env` or stop the process using port 3000:

```bash
# Find process using port 3000
lsof -i :3000
# Kill the process
kill -9 <PID>
```

### TypeScript Compilation Errors

**Solution:** Clean build artifacts and rebuild:

```bash
npm run clean
npm run build
```

---

## Next Steps

1. **Review Documentation**: Check the `docs/` folder for detailed architecture and design decisions
2. **Add Your Features**: Start building your API endpoints in `src/routes/` and `src/controllers/`
3. **Configure Production**: Update `.env` with production secrets and database URLs
4. **Deploy**: Deploy to your preferred platform (AWS, GCP, Heroku, etc.)

---

## Need Help?

- **Architecture**: See `docs/02-architecture.md`
- **Data Models**: See `docs/03-data-and-contracts.md`
- **Testing**: See `docs/04-quality-and-demo.md`
- **Enhancements**: See `ENHANCEMENTS.md` for recommended improvements

---

**Happy Coding! 🚀**
