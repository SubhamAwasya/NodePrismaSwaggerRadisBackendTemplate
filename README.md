# Express.js + Prisma + PostgreSQL + Redis Starter

A production-ready REST API starter pack built with Express.js, Prisma ORM, PostgreSQL database, and Redis background task queue in plain JavaScript.

## Features

- **JWT Authentication**: Secure user registration, login, and refresh token rotation.
- **Role-Based Access Control (RBAC)**: Middleware restricting specific API routes to user groups (e.g., `ADMIN`, `USER`).
- **Input Validation**: Robust validation of request headers, bodies, parameters, and queries using `Zod` schemas.
- **Background Jobs**: Integrated with `BullMQ` + `Redis` for offloading intensive processes (like emails) to asynchronous background threads.
- **File Uploads**: Handles multi-part file uploads using `Multer` with file size and mime-type limit filters.
- **Error Handling**: Standardized error responses using custom `ApiError` wrapper and catching Prisma database constraints automatically.
- **Logging**: Production-grade logging with `Winston` (logging to console in development and rotating files in production) and `Morgan` HTTP traffic streams.
- **API Documentation**: Automated Swagger documentation served interactively.
- **Dockerization**: Ready-to-go `Dockerfile` and `docker-compose.yml` defining API container, PostgreSQL database, and Redis.

---

## Directory Structure

```
├── prisma/
│   └── schema.prisma        # Prisma Database schemas and relation mappings
├── src/
│   ├── config/
│   │   ├── config.js        # Environment validation using Zod
│   │   ├── database.js      # Prisma Client manager
│   │   ├── logger.js        # Winston logging config
│   │   ├── mail.js          # Nodemailer SMTP transporter
│   │   └── redis.js         # IORedis connection client
│   ├── controllers/         # Endpoint request controllers (auth, user, uploads)
│   ├── middlewares/         # Global & custom middlewares (auth, errors, rate limits)
│   ├── routes/              # Express Router mount mappings
│   ├── services/            # Business & DB logic layer (auth, user, emails, queues)
│   ├── utils/               # Shared helper wrappers (ApiError, ApiResponse)
│   ├── workers/             # Asynchronous BullMQ background worker loops
│   ├── app.js               # Express application initialization
│   └── server.js            # Server entry point
├── uploads/                 # Local directory for media storage
├── .env.example             # Template env config
├── .env                     # Local configuration parameters (ignored by git)
├── Dockerfile               # Docker Node container definition
├── docker-compose.yml       # DB, Redis, and API service coordinator
└── package.json             # NPM dependencies
```

---

## Setup Instructions

### Option 1: Running with Docker (Recommended)

1. Ensure Docker and Docker Compose are installed.
2. Spin up all services:
   ```bash
   docker-compose up --build
   ```
3. Docker will start PostgreSQL, Redis, and build the Node API container. It will also run migrations and generate the Prisma Client automatically.
4. The server will be accessible at `http://localhost:3000`.

### Option 2: Running Locally

#### 1. Install Dependencies
```bash
npm install
```

#### 2. Configure Environment variables
Create a `.env` file from the template:
```bash
cp .env.example .env
```
Ensure your local PostgreSQL and Redis databases are running (you can optionally spin up the database and Redis services in the background using Docker):
```bash
docker-compose up -d db redis
```
Update the `DATABASE_URL`, `REDIS_URL`, `AUTH_MODE`, `USE_REDIS`, and `SESSION_SECRET` configurations in `.env` if necessary.

#### 3. Run Database Migrations & Seed Database
Deploy Prisma schemas to the database, generate the client, and seed default database records:
```bash
npx prisma db push
npx prisma generate
npx prisma db seed
```

#### 4. Run Server
Start the development server with automatic file reloading:
```bash
npm run dev
```

---

### Database Migration Workflow

Whenever you modify [`prisma/schema.prisma`](file:///c:/Disk-S/TEST/AdonisJS/prisma/schema.prisma) (for example, to create new tables, rename columns, or modify column types):

1. **Create & Apply Migration**:
   Run the migration tool to generate the SQL schema upgrade script and apply it to the database:
   ```bash
   npx prisma migrate dev --name add_category_table
   ```
   *Note: If you get a "Drift detected" warning in local development, typing `y` will wipe, recreate, and re-seed the test database automatically.*

2. **Sync client typings**:
   Ensure your local Prisma client is updated:
   ```bash
   npx prisma generate
   ```

---

### Database Connection Configurations

#### Connecting to Local Host PostgreSQL instead of Docker DB

If you want to use a PostgreSQL database installed directly on your host machine (Windows) rather than the Docker container:

##### Scenario A: Running the App Locally (`npm run dev`)
1. **Avoid Port Conflicts**: Stop the Docker database container if it is binding to port `5432`:
   ```bash
   docker-compose down
   ```
2. **Update your `.env` File**:
   Update `DATABASE_URL` in [`.env`](file:///c:/Disk-S/TEST/AdonisJS/.env) to match your host system's credentials, port, and database:
   ```env
   DATABASE_URL="postgresql://<local_user>:<local_password>@localhost:<local_port>/<local_db_name>?schema=public"
   ```

##### Scenario B: Running the App in Docker (`docker-compose up`)
1. **Update `docker-compose.yml`**:
   Inside Docker containers, `localhost` refers to the container itself. To reach the host database, update the `DATABASE_URL` environment variable for the `api` service in [`docker-compose.yml`](file:///c:/Disk-S/TEST/AdonisJS/docker-compose.yml) to use `host.docker.internal`:
   ```yaml
   DATABASE_URL=postgresql://<local_user>:<local_password>@host.docker.internal:5432/express_db?schema=public
   ```
2. **Allow External Connections on Host DB**:
   Configure local PostgreSQL to accept connection traffic from your Docker container subnet:
   - In **`postgresql.conf`** set:
     ```ini
     listen_addresses = '*'
     ```
   - In **`pg_hba.conf`** add:
     ```ini
     host    all             all             0.0.0.0/0               scram-sha-256
     ```
   - Restart the local PostgreSQL service to apply changes.

---

## API Endpoints & Docs

Once the server is running, navigate to:
👉 **[http://localhost:3000/api-docs](http://localhost:3000/api-docs)** to access the interactive Swagger documentation.
👉 **[http://localhost:3000/client](http://localhost:3000/client)** to access the visual testing playground client (WebSockets + Dual Auth).

### Summary of Routes

| Endpoint | Method | Middleware | Description |
|---|---|---|---|
| `/` | `GET` | None | Service Health Check |
| `/api/v1/auth/register` | `POST` | Rate Limiter | Create a new user account |
| `/api/v1/auth/login` | `POST` | Rate Limiter | Log in and receive JWT tokens |
| `/api/v1/auth/refresh` | `POST` | None | Rotate expired JWT access token |
| `/api/v1/auth/logout` | `POST` | None | Revoke session and refresh token |
| `/api/v1/users/me` | `GET` | Auth | Fetch active user profile details |
| `/api/v1/users` | `GET` | Auth + Admin | List all registered users (Admin only) |
| `/api/v1/upload` | `POST` | Auth | Upload single file (key: `file`) |
| `/api/v1/admin/users/:id/sessions` | `DELETE` | Auth + Admin | Invalidate user's sessions & JWT refresh tokens (force logout) |

---

## Authentication Architecture

This starter supports a **dual authentication model**:
1. **JWT (Stateless)**: Scans the request headers for `Authorization: Bearer <token>`.
2. **Session (Stateful)**: Uses `express-session` cookies (`connect.sid`), backed by a secure **Redis Store**.

The authentication middleware ([`auth.middleware.js`](file:///c:/Disk-S/TEST/AdonisJS/src/middlewares/auth.middleware.js)) automatically detects if a valid JWT is present first. If not, it falls back to validating the active Redis session.

---

## Admin Session Management (Force Logout)

Administrators have access to forcibly invalidate all active sessions and JWT refresh tokens for any user at any time.

- **Route**: `DELETE /api/v1/admin/users/:id/sessions`
- **Controller Logic**:
  1. Retrieves all active Redis session IDs for the target user (stored in a Redis set under `user:sessions:<userId>`).
  2. Deletes the corresponding session keys from Redis (`sess:<sessionId>`).
  3. Deletes all associated JWT refresh tokens from the database.
  4. Resolves instantly, terminating active browser sessions and preventing token renewal.

---

## Socket.io (WebSockets)

Socket.io is integrated into the Node HTTP server wrapper in [`src/server.js`](file:///c:/Disk-S/TEST/AdonisJS/src/server.js).

### Configuration & Service
The websocket engine is managed in [`src/services/socket.service.js`](file:///c:/Disk-S/TEST/AdonisJS/src/services/socket.service.js):
- **Initialization**: Socket.io attaches to the server with default CORS policies during startup.
- **Event Listeners**: Connect, disconnect, and custom channel join mappings are pre-configured.

### Broadcasting from services/controllers
You can import the socket service to emit events anywhere in your application:
```javascript
const socketService = require('../../services/socket.service');

// Emit to a specific room
socketService.getIO().to('room-name').emit('event-name', { data: 'hello' });

// Broadcast globally
socketService.getIO().emit('alert', { message: 'system update' });
```

---

## Feature Flags & Customization

You can toggle key features in your [`.env`](file:///c:/Disk-S/TEST/AdonisJS/.env) file to customize the server's behavior:

### 1. Authentication Mode Selection (`AUTH_MODE`)
Controls how users are authenticated by the middleware and how response payloads are formatted:
- **`AUTH_MODE=jwt`** (Default): The server uses stateless JWT authentication. Registration and login endpoints generate and return access/refresh tokens in the response payload.
- **`AUTH_MODE=session`**: The server uses stateful cookie sessions (`connect.sid`). Session objects are saved automatically, and JWT tokens are excluded from the responses.

### 2. Optional Redis Integration (`USE_REDIS`)
Allows running the application in environments without a running Redis server:
- **`USE_REDIS=true`** (Default): Uses Redis for session storage (`connect-redis`) and queues asynchronous background tasks (`BullMQ` email queue). Requires `REDIS_URL` to be set.
- **`USE_REDIS=false`**: Disables all Redis connections.
  - **Session Fallback**: Automatically falls back to standard in-memory session persistence (`MemoryStore`).
  - **Queue Fallback**: Disables the BullMQ worker. Asynchronous email queueing automatically falls back to direct synchronous SMTP delivery on the main thread.
  - **Revocation Fallback**: Manages session tracking and administrative forced logouts dynamically in-memory.

---

## Production Deployment

To run this application in a production environment, follow these production-grade practices:

### 1. Environment Configuration
Ensure your environment variables are configured with production values. Generate strong, random 64-character secrets for JWT tokens, set `NODE_ENV=production`, and use real managed instances for database, cache, and SMTP mail services:

```env
NODE_ENV=production
PORT=3000
AUTH_MODE=jwt
DATABASE_URL="postgresql://prod_user:secure_password@your-prod-db-host:5432/prod_db?schema=public"
USE_REDIS=true
REDIS_URL="redis://your-prod-redis-host:6379"
JWT_SECRET="super-secret-random-key-here"
JWT_REFRESH_SECRET="super-secret-refresh-key-here"
SESSION_SECRET="super-secret-session-cookie-key-here"
SMTP_HOST="smtp.sendgrid.net"
SMTP_PORT=587
SMTP_USER="apikey"
SMTP_PASS="your_real_smtp_password"
SMTP_FROM="info@yourdomain.com"
```

### 2. Database Migrations
Always run Prisma's production migration utility instead of prototyping tools (like `prisma db push`) to safely update schemas without risking data loss:
```bash
npx prisma migrate deploy
```

---

### Option A: Deployment with Docker (Recommended)
Since a Dockerfile is provided, you can bake and launch the service:

1. **Build the production image**:
   ```bash
   docker build -t express-api:production .
   ```
2. **Run the container**:
   ```bash
   docker run -d \
     --name express-api-prod \
     -p 3000:3000 \
     --env-file .env \
     --restart always \
     express-api:production
   ```

---

### Option B: Deployment on VM (Natively with PM2)
If hosting directly on an Ubuntu/Linux VM instance:

1. **Install only production dependencies**:
   ```bash
   npm ci --omit=dev
   ```
2. **Generate the Prisma client**:
   ```bash
   npx prisma generate
   ```
3. **Start the application in Cluster Mode** with a process manager like **PM2** to enable zero-downtime reloads and automatic restarts:
   ```bash
   # Install PM2 globally
   npm install -g pm2

   # Start in Cluster Mode utilizing all CPU cores
   NODE_ENV=production pm2 start src/server.js --name "express-api" -i max
   ```
4. **Ensure PM2 starts on server boot**:
   ```bash
   pm2 startup
   pm2 save
   ```

---

### Option C: Managed Platforms (Render, Railway, Fly.io, Heroku)
- **Build Command**: `npm ci && npx prisma generate`
- **Start Command**: `npx prisma migrate deploy && node src/server.js`
- **Environment Variables**: Configure them directly in your platform's console dashboard.

