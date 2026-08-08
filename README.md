# Project 35 — Phase 2: Core Backend Setup

Node.js/Express backend with PostgreSQL (Sequelize), JWT auth, and basic
Restaurant/MenuItem CRUD.

## 1. Setup

```bash
npm install
cp .env.example .env
```

Edit `.env` with your real RDS endpoint, DB credentials, and a JWT secret.

## 2. Run

```bash
npm run dev     # nodemon, auto-restarts on file changes
# or
npm start
```

You should see:
```
Database connection established.
Models synced.
Server running on port 5000
```

## 3. Test with Postman / curl

**Signup**
```bash
curl -X POST http://localhost:5000/api/auth/signup \
  -H "Content-Type: application/json" \
  -d '{"name":"Aarohi","email":"aarohi@example.com","password":"test1234","role":"restaurant"}'
```

**Login**
```bash
curl -X POST http://localhost:5000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"aarohi@example.com","password":"test1234"}'
```
Copy the `token` from the response.

**Create a restaurant (protected route)**
```bash
curl -X POST http://localhost:5000/api/restaurants \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <token>" \
  -d '{"name":"Spice Villa","address":"Dehradun","cuisineType":"North Indian"}'
```

**Get all restaurants (public)**
```bash
curl http://localhost:5000/api/restaurants
```

**Add a menu item (protected, must own the restaurant)**
```bash
curl -X POST http://localhost:5000/api/menu \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <token>" \
  -d '{"name":"Paneer Tikka","price":220,"restaurantId":"<restaurant-id-here>"}'
```

**Get a restaurant's menu (public)**
```bash
curl http://localhost:5000/api/menu/restaurant/<restaurant-id-here>
```

## Phase 2 checklist

- [ ] RDS PostgreSQL instance created and reachable
- [ ] `.env` filled in with real credentials
- [ ] `npm run dev` connects and syncs models without errors
- [ ] Signup + login return a valid JWT
- [ ] Creating a restaurant works with a valid token
- [ ] Creating a menu item under that restaurant works
- [ ] Public GET routes (restaurants list, single restaurant, menu by restaurant) work without a token

## What's next (Phase 4)

Real-time order tracking with Socket.io, and Redis for caching + scaling
Socket.io across multiple server instances.

---

# Phase 3: Order Management APIs

Adds Order + OrderItem models, order placement, status flow, and async
restaurant notifications via AWS SQS.

## Setup

1. Create an SQS queue in AWS (Standard queue is fine to start).
2. Copy its Queue URL into `.env` as `SQS_QUEUE_URL`, and set `AWS_REGION`
   to match the queue's region.
3. Make sure your AWS credentials are available - either via `aws configure`
   locally, an IAM role (if running on EC2 later), or explicit
   `AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY` in `.env`.
4. `npm install` (pulls in `@aws-sdk/client-sqs`).

If `SQS_QUEUE_URL` isn't set, order placement still works - the app just
logs a warning and skips the queue step. Useful for local testing before
AWS is wired up.

## Test with curl

**Place an order (as a customer)**
```bash
curl -X POST http://localhost:5000/api/orders \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <customer-token>" \
  -d '{
    "restaurantId": "<restaurant-id>",
    "deliveryAddress": "123 Rajpur Road, Dehradun",
    "items": [
      { "menuItemId": "<menu-item-id>", "quantity": 2 }
    ]
  }'
```

**View your own orders (as a customer)**
```bash
curl http://localhost:5000/api/orders/mine \
  -H "Authorization: Bearer <customer-token>"
```

**View incoming orders for your restaurant (as the owner)**
```bash
curl http://localhost:5000/api/orders/restaurant/<restaurant-id> \
  -H "Authorization: Bearer <owner-token>"
```

**Update an order's status (as the restaurant owner)**
```bash
curl -X PUT http://localhost:5000/api/orders/<order-id>/status \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <owner-token>" \
  -d '{"status":"accepted"}'
```

Valid transitions: `placed → accepted → preparing → out_for_delivery → delivered`,
and any state before `delivered` can move to `cancelled`. Skipping a step
(e.g. `placed` straight to `delivered`) is rejected.

## Phase 3 checklist

- [ ] SQS queue created, URL added to `.env`
- [ ] Placing an order calculates the total correctly from real menu prices
- [ ] Order + OrderItems are created together (check the DB - both tables populated)
- [ ] A message appears in the SQS queue after placing an order
- [ ] Customer can view their own order history
- [ ] Restaurant owner can view incoming orders for their restaurant (and only their own)
- [ ] Status update rejects invalid transitions (e.g. skipping steps)
- [ ] Status update rejects requests from a non-owner

## What's next (Phase 4)

Real-time order tracking with Socket.io, and Redis for caching + scaling
Socket.io across multiple server instances.
