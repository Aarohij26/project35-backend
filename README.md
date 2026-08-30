# PathToPlate — Cloud-Powered Food Delivery Platform

A full-stack food delivery application: a Node.js/Express REST API backed by PostgreSQL, deployed on AWS EC2/RDS with asynchronous order notifications via SQS, plus a lightweight HTML/JS frontend client.

Built as **Project 35**, developed in phases — auth & core CRUD, order management, and (upcoming) real-time tracking.

## Table of Contents

- [Architecture](#architecture)
- [Features](#features)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Data Model](#data-model)
- [Frontend](#frontend)
- [Getting Started](#getting-started)
- [Environment Variables](#environment-variables)
- [API Reference](#api-reference)
- [Order Status Lifecycle](#order-status-lifecycle)
- [Deployment](#deployment)
- [Testing Checklist](#testing-checklist)
- [Roadmap](#roadmap)
- [Contributing](#contributing)

## Architecture

```mermaid
flowchart LR
    subgraph Client
        FE["pathtoplate-frontend.html<br/>(vanilla JS SPA)"]
    end

    subgraph "EC2 — Express API"
        MW[Auth Middleware<br/>JWT verify]
        RT[Routes]
        CT[Controllers]
        SV[SQS Service]
        RT --> MW --> CT
        CT --> SV
    end

    subgraph AWS
        RDS[(RDS PostgreSQL)]
        SQS[[SQS Queue]]
    end

    FE -- "HTTPS / REST + JWT" --> RT
    CT -- "Sequelize ORM" --> RDS
    SV -- "SendMessageCommand" --> SQS
    SQS -.-> Worker[Downstream notification<br/>worker — Phase 4]

    GH[GitHub Actions] -- "ssh + pm2 restart" --> EC2[(EC2 instance)]
```

**Request flow, end to end:**

1. The frontend (or any HTTP client) calls the Express API over REST.
2. Protected routes pass through `authMiddleware`, which verifies the JWT and attaches `{ id, role }` to `req.user`.
3. Controllers talk to PostgreSQL through Sequelize models (`User`, `Restaurant`, `MenuItem`, `Order`, `OrderItem`).
4. Placing an order writes `Order` + `OrderItem` rows in one flow, then fires an async, non-blocking message to SQS via `sqsService.js` — a queue failure never fails the order itself.
5. On every push to `main`, GitHub Actions SSHes into the EC2 instance, pulls the latest code, reinstalls dependencies, and restarts the app under PM2.

**Live deployment:** the backend currently runs on an EC2 instance at `13.126.199.186:5000`, which is also the default target baked into the frontend's API base URL field.

## Features

- **Authentication** — JWT-based signup/login, bcrypt-hashed passwords, role support (`customer`, `restaurant`, `delivery`, `admin`)
- **Restaurants** — Full CRUD, owner-scoped writes, public browsing
- **Menus** — Full CRUD per restaurant, `isAvailable` flag to 86 an item without deleting it
- **Orders** — Multi-item order placement with server-side total calculation, price-at-order snapshotting, enforced status-transition state machine, owner- and customer-scoped views
- **Async notifications** — Order events pushed to AWS SQS without blocking the customer-facing request
- **CI/CD** — GitHub Actions auto-deploys `main` to EC2 via SSH + PM2
- **Frontend** — A single-file HTML/JS SPA with landing, auth, browse/menu/cart/checkout, live order tracking, and a restaurant owner dashboard, all talking to the API directly with polling-based live updates

## Tech Stack

| Layer | Technology |
|---|---|
| Runtime | Node.js, Express 4 |
| Database | PostgreSQL, accessed via Sequelize 6 (`pg` / `pg-hstore`) |
| Auth | `jsonwebtoken` + `bcryptjs` |
| Messaging | AWS SQS (`@aws-sdk/client-sqs`) |
| Config | `dotenv` |
| CORS | `cors` |
| Dev tooling | `nodemon` |
| Frontend | Static HTML + JavaScript |
| Hosting | AWS EC2 (app) + AWS RDS (Postgres) |
| CI/CD | GitHub Actions → SSH → PM2 |

## Project Structure

```
project35-backend/
├── .github/workflows/
│   └── deploy.yml              # CI: SSH into EC2, git pull, npm install, pm2 restart
├── src/
│   ├── app.js                  # Express app, middleware, route mounting, health check
│   ├── config/
│   │   └── db.js               # Sequelize connection (Postgres over SSL, for RDS)
│   ├── controllers/
│   │   ├── authController.js
│   │   ├── restaurantController.js
│   │   ├── menuController.js
│   │   └── orderController.js
│   ├── middleware/
│   │   └── authMiddleware.js   # JWT verification, attaches req.user
│   ├── models/
│   │   ├── User.js
│   │   ├── Restaurant.js
│   │   ├── MenuItem.js
│   │   ├── Order.js
│   │   └── OrderItem.js
│   ├── routes/
│   │   ├── authRoutes.js
│   │   ├── restaurantRoutes.js
│   │   ├── menuRoutes.js
│   │   └── orderRoutes.js
│   └── services/
│       └── sqsService.js       # Publishes ORDER_PLACED events to SQS
├── pathtoplate-frontend.html   # Standalone frontend client
├── server.js                   # Entry point: connects DB, syncs models, starts server
├── .env.example
├── package.json
└── README.md
```

## Data Model

```mermaid
erDiagram
    USER ||--o{ RESTAURANT : owns
    USER ||--o{ ORDER : places
    RESTAURANT ||--o{ MENUITEM : lists
    RESTAURANT ||--o{ ORDER : receives
    ORDER ||--o{ ORDERITEM : contains
    MENUITEM ||--o{ ORDERITEM : "ordered as"

    USER {
        uuid id PK
        string name
        string email UK
        string password "bcrypt hash"
        enum role "customer|restaurant|delivery|admin"
    }
    RESTAURANT {
        uuid id PK
        string name
        string address
        string cuisineType
        string imageUrl
        uuid ownerId FK
    }
    MENUITEM {
        uuid id PK
        string name
        float price
        string description
        boolean isAvailable
        uuid restaurantId FK
    }
    ORDER {
        uuid id PK
        uuid customerId FK
        uuid restaurantId FK
        enum status "placed|accepted|preparing|out_for_delivery|delivered|cancelled"
        float totalAmount
        string deliveryAddress
    }
    ORDERITEM {
        uuid id PK
        uuid orderId FK
        uuid menuItemId FK
        integer quantity
        float priceAtOrder "price snapshot at order time"
    }
```

All primary keys are UUIDs, and every model has `createdAt` / `updatedAt` timestamps managed by Sequelize. `OrderItem.priceAtOrder` snapshots the menu price at the moment of purchase, so later price changes never rewrite order history.

## Frontend

`pathtoplate-frontend.html` is a self-contained single-page app — no build step, no framework, just vanilla JS rendering strings into a `#root` div and re-rendering on every state change. It's a full client for the API above, covering both the customer and restaurant-owner journeys.

### Views

| View | Role | Description |
|---|---|---|
| Landing | Public | Marketing page — hero, featured categories, popular restaurants, how-it-works, testimonials |
| Login / Sign up | Public | Auth forms with client-side validation; sign-up lets the user pick `customer` or `restaurant` |
| Browse | Customer | Restaurant grid pulled from `GET /api/restaurants` |
| Menu | Customer | A restaurant's menu (`GET /api/menu/restaurant/:id`) with quantity steppers |
| Cart | Customer | Slide-out drawer, delivery address field, checkout → `POST /api/orders` |
| Orders | Customer | Order history (`GET /api/orders/mine`), click through to tracking |
| Tracking | Both | Visual progress bar over the order status stages, or a cancelled state |
| Profile | Customer | Basic account info and a shortcut to order history |
| Dashboard | Restaurant owner | Restaurant setup, menu management, and a live incoming-orders panel with status-advance buttons |

### State & data flow

All UI state lives in one in-memory `state` object (auth token, current user, current page, restaurants, cart, etc.) — there's no router or component tree, just a `render()` function that re-stringifies the whole view based on `state.page`. API calls go through a single `api()` helper that attaches the JWT (`Authorization: Bearer <token>`) automatically once the user is logged in, and surfaces errors via a toast.

### Live updates

There's no WebSocket yet (that's the Phase 4 Socket.io work below) — instead, a 5-second `setInterval` poll refreshes whichever data the current view needs (`/orders/mine`, `/orders/restaurant/:id`), skipped while the user is actively typing in a field so it doesn't clobber input.

### Configuring the API endpoint

A small bar pinned to the top of the page lets you point the frontend at any backend instance without editing code — enter a base URL and click **Set**. It pings `GET /health` to confirm connectivity and shows a connected/unreachable indicator. The page ships with this pre-filled to the live deployment:

```
http://13.126.199.186:5000/api
```

Change it to `http://localhost:5000/api` only if you're running the backend locally instead of against the deployed EC2 instance.

### Running it

Just open the HTML file in a browser — no build tools required. It's pre-configured to talk to the live backend at `http://13.126.199.186:5000/api`; only change the API base URL bar if you're pointing it at a different instance (e.g. one you're running locally).

## Getting Started

The backend is already deployed and running on an EC2 instance at `13.126.199.186:5000` — the frontend points there by default, and the curl examples below use that live URL. Follow the steps in this section only if you want to run your own copy of the backend (locally or on new infrastructure); if you just want to use the app, open `pathtoplate-frontend.html` in a browser and skip ahead to [Frontend](#frontend).

### Prerequisites

- Node.js (LTS) and npm
- A PostgreSQL database (e.g. an AWS RDS instance) — the connection is configured to use SSL, matching RDS defaults
- An AWS account with an SQS queue (optional for local dev — see [Environment Variables](#environment-variables))

### 1. Clone and install

```bash
git clone https://github.com/Aarohij26/project35-backend.git
cd project35-backend
npm install
```

### 2. Configure environment

```bash
cp .env.example .env
```

Fill in your real values (see next section for what each one does).

### 3. Run the server

```bash
npm run dev     # nodemon — auto-restarts on file changes
# or
npm start
```

On success:

```
Database connection established.
Models synced.
Server running on port 5000
```

> `server.js` calls `sequelize.sync({ alter: true })` on boot, so your tables stay in sync with the models automatically during development. Switch to real migrations before running this in production.
>
> This spins up a server on `http://localhost:5000` — separate from the live deployment at `13.126.199.186:5000`. If you want the frontend to hit your local copy instead, change the API base URL bar to `http://localhost:5000/api`.

### 4. Run the frontend

`pathtoplate-frontend.html` is a static file — open it directly in a browser. By default it points at the live deployment (`http://13.126.199.186:5000/api`); switch the API base URL bar at the top of the page to `http://localhost:5000/api` if you want it to talk to a locally running backend instead.

### 5. Health check

```bash
# against the live deployment
curl http://13.126.199.186:5000/health

# or, if running locally
curl http://localhost:5000/health
```

## Environment Variables

| Variable | Required | Description |
|---|---|---|
| `DB_NAME` | Yes | PostgreSQL database name |
| `DB_USER` | Yes | PostgreSQL username |
| `DB_PASSWORD` | Yes | PostgreSQL password |
| `DB_HOST` | Yes | Database host (e.g. your RDS endpoint) |
| `DB_PORT` | No (default `5432`) | Database port |
| `JWT_SECRET` | Yes | Secret used to sign/verify JWTs — use a long random string |
| `PORT` | No (default `5000`) | Port the Express server listens on |
| `AWS_REGION` | No (default `ap-south-1`) | Region of your SQS queue |
| `SQS_QUEUE_URL` | No | SQS queue URL for order notifications — if unset, order placement still works and the app just logs a warning instead of failing |
| `AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY` | No | Only needed if not using `aws configure` or an IAM role |

## API Reference

All protected routes require an `Authorization: Bearer <token>` header, obtained from `/api/auth/login` or `/api/auth/signup`.

> The examples below use the live deployment (`http://13.126.199.186:5000`). Swap in `http://localhost:5000` if you're running the backend yourself.

### Auth

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| POST | `/api/auth/signup` | Public | Create a user account |
| POST | `/api/auth/login` | Public | Log in, returns a JWT |

```bash
curl -X POST http://13.126.199.186:5000/api/auth/signup \
  -H "Content-Type: application/json" \
  -d '{"name":"Aarohi","email":"aarohi@example.com","password":"test1234","role":"restaurant"}'

curl -X POST http://13.126.199.186:5000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"aarohi@example.com","password":"test1234"}'
```

### Restaurants

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| GET | `/api/restaurants` | Public | List all restaurants |
| GET | `/api/restaurants/:id` | Public | Get a single restaurant |
| POST | `/api/restaurants` | Protected | Create a restaurant (owned by the caller) |
| PUT | `/api/restaurants/:id` | Protected | Update a restaurant |
| DELETE | `/api/restaurants/:id` | Protected | Delete a restaurant |

```bash
curl -X POST http://13.126.199.186:5000/api/restaurants \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <token>" \
  -d '{"name":"Spice Villa","address":"Dehradun","cuisineType":"North Indian"}'
```

### Menu

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| GET | `/api/menu/restaurant/:restaurantId` | Public | List a restaurant's menu |
| POST | `/api/menu` | Protected | Add a menu item (must own the restaurant) |
| PUT | `/api/menu/:id` | Protected | Update a menu item |
| DELETE | `/api/menu/:id` | Protected | Delete a menu item |

```bash
curl -X POST http://13.126.199.186:5000/api/menu \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <token>" \
  -d '{"name":"Paneer Tikka","price":220,"restaurantId":"<restaurant-id>"}'
```

### Orders

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| POST | `/api/orders` | Protected | Place an order (as a customer) |
| GET | `/api/orders/mine` | Protected | View your own order history |
| GET | `/api/orders/restaurant/:restaurantId` | Protected | View incoming orders (as the owner) |
| PUT | `/api/orders/:id/status` | Protected | Update an order's status (as the owner) |

```bash
curl -X POST http://13.126.199.186:5000/api/orders \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <customer-token>" \
  -d '{
    "restaurantId": "<restaurant-id>",
    "deliveryAddress": "123 Rajpur Road, Dehradun",
    "items": [
      { "menuItemId": "<menu-item-id>", "quantity": 2 }
    ]
  }'

curl -X PUT http://13.126.199.186:5000/api/orders/<order-id>/status \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <owner-token>" \
  -d '{"status":"accepted"}'
```

### Health

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| GET | `/health` | Public | Liveness check, returns `{"status":"ok"}` |

## Order Status Lifecycle

```mermaid
stateDiagram-v2
    [*] --> placed
    placed --> accepted
    accepted --> preparing
    preparing --> out_for_delivery
    out_for_delivery --> delivered
    delivered --> [*]

    placed --> cancelled
    accepted --> cancelled
    preparing --> cancelled
    out_for_delivery --> cancelled
```

Status updates are validated server-side: any state before `delivered` may move to `cancelled`, but skipping a step forward (e.g. `placed` straight to `delivered`) is rejected. Only the restaurant owner can update status; a non-owner attempting it is rejected.

When an order is placed, `orderController` also calls `sqsService.notifyRestaurantOfNewOrder()`, which publishes an `ORDER_PLACED` message (order ID, restaurant ID, customer ID, total, timestamp) to SQS. This is fire-and-forget from the customer's perspective — a queue failure is logged but never fails the order.

## Deployment

The included `.github/workflows/deploy.yml` runs on every push to `main`:

1. SSHes into an EC2 instance using secrets (`EC2_HOST`, `EC2_USER`, `EC2_SSH_KEY`).
2. `git pull origin main`
3. `npm install`
4. `pm2 restart project35`

To set this up yourself:

- Provision an EC2 instance, install Node.js, PM2, and clone the repo to `~/project35-backend`.
- Start it once manually with `pm2 start server.js --name project35` so PM2 knows the process.
- Point an RDS PostgreSQL instance's security group to allow inbound traffic from the EC2 instance.
- Add `EC2_HOST`, `EC2_USER`, and `EC2_SSH_KEY` as repository secrets in GitHub.

## Testing Checklist

- [ ] RDS PostgreSQL instance created and reachable
- [ ] `.env` filled in with real credentials
- [ ] `npm run dev` connects and syncs models without errors
- [ ] Signup + login return a valid JWT
- [ ] Creating a restaurant works with a valid token
- [ ] Creating a menu item under that restaurant works
- [ ] Public GET routes work without a token
- [ ] Placing an order calculates the total correctly from real menu prices
- [ ] Order + OrderItems are created together in the database
- [ ] A message appears in the SQS queue after placing an order
- [ ] Customers can view their own order history
- [ ] Restaurant owners can view only their own incoming orders
- [ ] Invalid status transitions are rejected
- [ ] Status updates from non-owners are rejected

## Roadmap

- **Real-time order tracking** with Socket.io
- **Redis** for caching and scaling Socket.io across multiple server instances
- Migrate from `sequelize.sync({ alter: true })` to versioned migrations for production safety
- Restaurant image uploads to S3 (`Restaurant.imageUrl` is already modeled for this)

## Contributing

Issues and pull requests are welcome. Please open an issue first to discuss any significant change.

## License

No license specified yet — all rights reserved by the author unless stated otherwise.
