# Backend Developer Documentation & Architecture Guide

Welcome to the **Express + Prisma + PostgreSQL + Redis** production starter. This guide provides a detailed walkthrough of the backend design patterns, directory structure, data flows, and security protocols to help any developer understand and work on this codebase.

---

## 1. Project Directory Structure

```text
├── docs/
│   └── developer_guide.md           # This document
├── frontend/                        # Visual Playground client
│   ├── index.html                   # Playground UI structure
│   ├── style.css                    # Styling
│   └── app.js                       # Socket.io client & API requests
├── prisma/
│   ├── schema.prisma                # Prisma Database Models schema
│   └── seed.js                      # Default DB records seed script
├── src/
│   ├── config/                      # Environment variables, database, & mail config
│   │   ├── config.js                # Zod Env verification schema & exports
│   │   ├── database.js              # PrismaClient instance
│   │   ├── logger.js                # Winston verbose logger
│   │   ├── mail.js                  # Nodemailer SMTP transporter
│   │   └── redis.js                 # Conditional ioredis connection client
│   ├── middlewares/                 # Express global middlewares
│   │   ├── auth.middleware.js       # Dynamic Authentication guard (JWT / Session)
│   │   ├── error.middleware.js      # Global error conversion and custom responses
│   │   ├── logging.middleware.js    # Dev payload logger (separators, colors)
│   │   └── rateLimiter.js           # API limiters (Auth attempts & global request limit)
│   ├── modules/                     # Modular Feature Directory
│   │   ├── admin/                   # Administrative tasks (revocations, user list)
│   │   ├── auth/                    # Registration, login, token refresh, logout
│   │   ├── upload/                  # Multer file storage controllers
│   │   └── user/                    # Profiles and standard queries
│   ├── services/                    # Shared Application Services
│   │   ├── email.service.js         # Email notifications (queue wrapper & fallback)
│   │   ├── queue.service.js         # BullMQ background task initializer
│   │   └── socket.service.js        # Socket.io connection security and events
│   ├── utils/                       # Common utilities
│   │   ├── apiError.js              # Custom HTTP Error class
│   │   ├── apiResponse.js           # Standardized API response format wrapper
│   │   └── session.util.js          # Dynamic Redis/Memory active session tracker
│   ├── app.js                       # Express app configuration & middlewares
│   ├── routes.js                    # Core API v1 router mapping
│   └── server.js                    # Server boot loader & HTTP wrapper for Socket.io
├── .env                             # Environment configuration variables
├── docker-compose.yml               # Local DB & Redis service container configuration
└── package.json                     # Dependency list and dev scripts
```

---

## 2. Core Config & Feature Flags

The application utilizes two environment variables to control its core behavior, making it flexible for both minimal environments (no Redis) and different security requirements:

### A. Authentication Mode (`AUTH_MODE`)
Configured in `.env` as `AUTH_MODE=jwt` or `AUTH_MODE=session` (Defaults to `jwt`).
* **`jwt` Mode (Stateless)**:
  - Client sends requests with headers: `Authorization: Bearer <JWT_Token>`.
  - Authentication is checked statelessly in-memory via `jsonwebtoken`.
  - Login/Register responses contain an access and refresh token.
* **`session` Mode (Stateful)**:
  - Client sends cookies. Authentication reads the cookie (`connect.sid`).
  - Auth data is stored statefully on the server.
  - Login/Register responses omit token parameters, utilizing cookie handshakes instead.

### B. Redis Integration (`USE_REDIS`)
Configured in `.env` as `USE_REDIS=true` or `USE_REDIS=false` (Defaults to `true`).
* **`true` Mode**:
  - Session cookies are backed securely in Redis (`connect-redis`).
  - Emails are dispatched asynchronously via the **BullMQ** background task queue.
* **`false` Mode**:
  - **Memory Session**: Sessions automatically fall back to Express's built-in `MemoryStore`.
  - **Direct SMTP**: Background queues are bypassed. Emails are sent synchronously in the main thread.
  - **Memory Session Tracker**: Administrative session revocations are managed locally in-memory.

---

## 3. Data Flow & Security Protocols

### A. Secure Authentication Middleware
The auth middleware parses client credentials according to the selected mode:
```mermaid
graph TD
    A[Incoming API Request] --> B{AUTH_MODE value?}
    B -- jwt --> C[Read Authorization Header]
    C --> D{Bearer token found?}
    D -- Yes --> E[Verify JWT via jsonwebtoken]
    D -- No --> F[Throw 401 Unauthorized]
    E -- Valid --> G[Attach req.user & next()]
    E -- Expired/Invalid --> F
    
    B -- session --> H[Read cookie connect.sid]
    H --> I{Active Session ID in store?}
    I -- Yes --> J{If USE_REDIS=false: Still in active sessions tracker?}
    J -- Yes --> G
    J -- No/Revoked --> F
    I -- No --> F
```

### B. Secure Socket.io Handshake Authentication
To prevent unauthorized clients from subscribing to private event channels (like `user:${userId}`), Socket.io enforces connection validation:
* **JWT Handshake**: Reads `socket.handshake.auth.token`, validates it against the JWT secret, and saves `socket.userId`.
* **Session Handshake**: Wraps the Express Session middleware on the handshake request, validates the session cookie, and saves `socket.userId`.
* **Channel Restriction**: The `join` event listener prevents clients from subscribing to any room starting with `user:` unless it matches their validated `socket.userId`.

---

## 4. Background Job Architecture (BullMQ)

When `USE_REDIS=true`, email jobs are decoupled from HTTP request cycles:
1. **Queueing**: `emailService.sendEmail` adds the email payload to the `emailQueue`.
2. **Worker Processing**: The asynchronous background worker (`src/workers/email.worker.js`) picks up the task, connects to SMTP via Nodemailer, and attempts transmission.
3. **Retries & Cleanups**: Jobs are configured with **exponential backoff (3 attempts)**. Successfully completed jobs are automatically removed from Redis to keep memory usage low.

If Redis is disabled (`USE_REDIS=false`), this entire architecture transparently falls back to direct, synchronous SMTP sending on the main thread, allowing the app to run without needing a Redis container.

---

## 5. Graceful Shutdown Protocol

During a deployment rollback or server termination, the application intercept signals (`SIGTERM`, `SIGINT`) to prevent database corruption and active request drops:
1. Stops accepting new HTTP connections.
2. Waits for ongoing requests to finish processing.
3. Gracefully disconnects from the PostgreSQL database (`prisma.$disconnect()`).
4. Safely shuts down the Redis client (`redis.quit()`) and releases the port.
