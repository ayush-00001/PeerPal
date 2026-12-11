# PeerPal 🤝

**A MERN-stack platform that helps college students find peers for shared rides, roommates, study partners and project teams.**

🔗 **Live demo:** https://peerpal-rho.vercel.app  ·  **API:** https://peerpal-api.vercel.app/api/v1/health

---

## 1. The Problem

On a college campus, coordination happens in scattered WhatsApp groups: *"anyone going to the airport Friday?"*, *"need a roommate near campus"*, *"looking for a teammate who knows React"*. Messages get buried, there's no record of who's committed, and no way to filter by what you actually need.

**PeerPal** gives each of these needs a structured home. Students post a request, others browse and filter, join with one click, and the creator gets notified. Joined project teams get a goal tracker so work can be assigned and checked off.

---

## 2. Features & User Workflows

| Area | What a user can do |
|---|---|
| **Accounts** | Sign up with an avatar, log in/out, edit profile. Passwords are bcrypt-hashed; sessions use a JWT in an httpOnly cookie. Optional email OTP verification (via Resend). |
| **Ride sharing** | Post a ride (source, destination, date, seats, price/person), browse and filter rides by source, destination, max price and date, join a ride (seat limits enforced), leave a ride, and edit, delete or remove members from your own rides. The creator is emailed when someone joins or the ride fills up. |
| **Roommate finder** | Post a roommate listing with preferences, browse, join, and manage your listings. |
| **Learning partners & projects** | Post a learning request or project idea with a team size. When enough people join, it can be turned into a **Project**. |
| **Project goals** | The project creator creates goals and assigns them to members. Assignees mark goals complete, and you can view pending and completed goals per project. |
| **Friends** | Search users, send and accept friend requests, and view notifications. |
| **Admin** | A secret-key admin login gives platform stats, user and chat lists, and message moderation. |

**Core workflow (ride sharing):**
`Sign up → Create ride → Another user browses /rides → filters → joins → creator gets an email → a 1:1 chat is created between them → creator manages members from "My Rides"`

---

## 3. Tech Stack

| Layer | Technology |
|---|---|
| **Frontend** | React 18 + TypeScript (Create React App), Redux Toolkit, React Router 7, Axios, styled-components, Framer Motion, Chart.js, react-hot-toast |
| **Backend** | Node.js 22 (ES modules), Express 4, express-validator, Multer, JSON Web Tokens, bcrypt, Socket.io |
| **Database** | MongoDB with Mongoose 8 (MongoDB Atlas in production) |
| **Optional services** | Cloudinary or Vercel Blob (file storage), Resend (email), Google Gemini (project goal suggestions). Every one has a local fallback. |
| **Testing** | Node's built-in test runner (`node:test`), Supertest, mongodb-memory-server |
| **Hosting** | Vercel (two projects: static frontend + serverless API) |

---

## 4. Architecture

```mermaid
flowchart LR
    U[Browser<br/>React + Redux] -->|"/api/* (same origin)"| FE[Vercel: frontend<br/>static build + rewrite]
    FE -->|proxy| API[Vercel: Express API<br/>serverless function]
    API --> MW[Middleware<br/>cookie auth · validators · multer]
    MW --> C[Controllers<br/>user · ride · roommate · learner · project · goal · chat · admin]
    C --> M[(MongoDB Atlas<br/>Mongoose models)]
    C -.optional.-> S[Cloudinary / Vercel Blob<br/>Resend email · Gemini]
```

**Why the `/api` proxy?** The frontend's `vercel.json` rewrites `/api/*` to the backend, so the browser sees one origin and the httpOnly auth cookie stays first-party. Without it, browsers that block third-party cookies would log users out.

**Request lifecycle (backend):**

```
route  →  isAuthenticated (verifies JWT cookie)  →  express-validator rules  →  validateHandler
       →  controller wrapped in TryCatch  →  Mongoose  →  JSON response
                       ↓ any error
               errorMiddleware → { success: false, message } with the right status code
```

### Project structure

```
PeerPal/
├── PeerPal-Backend/
│   ├── app.js              # Express app, Socket.io, route mounting, 404 + error handlers
│   ├── routes/             # One router per resource (user, ride, roommate, learner, project, goals, chat, admin)
│   ├── controllers/        # Request handlers / business logic
│   ├── models/             # Mongoose schemas (User, Ride, Roommate, Learner, Project, Goal, Chat, Message, Request)
│   ├── middlewares/        # auth.js (JWT cookie), error.js (TryCatch, errorMiddleware, notFound), multer.js
│   ├── lib/validators.js   # express-validator rule sets
│   ├── utils/              # features.js (uploads, email, tokens), utility.js (ErrorHandler)
│   ├── emails/             # Email templates
│   ├── seeders/            # Fake-data seeders (faker)
│   └── tests/api.test.js   # Integration tests
│
└── PeerPal-main/           # React + TypeScript SPA
    └── src/
        ├── components/     # Pages and UI pieces (rides, roommates, learners, goals, auth, layout)
        ├── pages/          # Detail and "my requests" pages
        ├── redux/          # store, slices (reducers/), async thunks (thunks/)
        ├── constants/      # API base URL, socket event names
        └── App.tsx         # Routes + protected-route shell
```

### Main API endpoints (`/api/v1`)

| Method | Endpoint | Auth | Purpose |
|---|---|---|---|
| GET | `/health` | – | Health check (reports DB connection) |
| POST | `/user/new` | – | Sign up (multipart, with `avatar`) |
| POST | `/user/login` | – | Log in, sets cookie |
| GET | `/user/me` | ✅ | Current user |
| GET | `/user/logout` | ✅ | Clear cookie |
| GET | `/ride/all?source=&destination=&prizePerPerson=&date=&page=` | – | List and filter rides |
| GET | `/ride/get/:id` | – | Ride details |
| POST | `/ride/new` | ✅ | Create ride (validated) |
| PUT | `/ride/join/:id` | ✅ | Join a ride |
| GET | `/ride/leave/:id` | ✅ | Leave a ride |
| PUT / DELETE | `/ride/:id` | ✅ creator | Edit / delete own ride |
| `…` | `/roommate/*`, `/learner/*`, `/project/*`, `/goal/*`, `/chat/*`, `/admin/*` | ✅ | Same pattern for the other resources |

All responses use the shape `{ success: boolean, message?: string, ...data }`.

---

## 5. Setup & Installation

**Prerequisites:** Node.js 22, npm, and MongoDB (local `mongod` or a free MongoDB Atlas cluster).

```bash
git clone https://github.com/ayush-00001/PeerPal.git
cd PeerPal

# Backend
cd PeerPal-Backend
npm install
cp .env.example .env       # then edit the values below

# Frontend
cd ../PeerPal-main
npm install
```

**Backend `.env`** (only the first block is required):

```env
PORT=5000
NODE_ENV=DEVELOPMENT
MONGO_URI=mongodb://127.0.0.1:27017
JWT_SECRET=any-long-random-string
ADMIN_SECRET_KEY=change-me
CLIENT_URL=http://localhost:3000
SERVER_URL=http://localhost:5000

# Optional. Leave these blank and the app still works:
CLOUDINARY_CLOUD_NAME=      # blank → uploads saved to ./uploads
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=
RESEND_KEY=                 # blank → signups auto-verified, emails only logged
MAIL_FROM=
GEMINI_API_KEY=             # blank → built-in default goal suggestions
BLOB_READ_WRITE_TOKEN=      # Vercel Blob storage (production)
```

The frontend needs no `.env` for local development. It calls `http://localhost:5000` automatically. Set `REACT_APP_SERVER` to point it somewhere else.

---

## 6. Running the Application

```bash
# Terminal 1: API on http://localhost:5000
cd PeerPal-Backend
npm run dev

# Terminal 2: React app on http://localhost:3000
cd PeerPal-main
npm start
```

Optional: seed fake users with the scripts in `PeerPal-Backend/seeders/`.

### Deploying (Vercel)

The frontend and backend are two Vercel projects, deployed with the Vercel CLI from their own folders:

```bash
cd PeerPal-Backend && vercel deploy --prod   # API → peerpal-api.vercel.app
cd PeerPal-main    && vercel deploy --prod   # SPA → peerpal-rho.vercel.app
```

The root `vercel.json` skips git-triggered builds. Both projects are linked to this repo, and a build from the repo root would deploy an empty backend.

### Running the tests

```bash
cd PeerPal-Backend
npm test
```

The tests start an **in-memory MongoDB** (`mongodb-memory-server`), so they need no database setup and never touch real data. Cloudinary, email and Gemini are switched off for the run. The first run downloads a MongoDB binary of about 70 MB.

**Coverage: 26 tests across the major workflows.**

| Suite | What is verified |
|---|---|
| Server basics | Health check and DB status · unknown routes return a JSON 404 · malformed JSON returns 400, not 500 |
| Auth workflow | Validation messages for missing name, bad email and short password · avatar required · signup sets a cookie and **never returns the password** · **DB check: the password is stored as a bcrypt hash** · duplicate email rejected · wrong password → 401 · protected route returns 401 with no or forged token and 200 with a real one |
| Ride workflow | Login required · field-level validation (seats, price, date, phone) · ride created **and verified in the DB** · free rides (price 0) allowed · public listing · malformed id → 400, unknown id → 404 · creator can't join own ride · **a user can join only once (DB member count checked)** · only the creator can edit or delete (403 otherwise) · joined and created ride lists return the right shape |
| Roommates | A user's own listings are returned under `roommates` (regression test for the empty "My Roommates" bug) |
| Project goals | Field validation · only the project creator can add goals (403 otherwise) · goal assigned to a member shows with populated name · only an assignee can complete a goal, and only once · completed-goals view · delete removes it |

---

## 7. Screenshots

Captured from a local run seeded with demo data.

| Landing page | Sign up |
|---|---|
| ![Landing](docs/screenshots/landing.png) | ![Sign up](docs/screenshots/signup.png) |

| Ride sharing: browse & filter | Ride details with members |
|---|---|
| ![Rides](docs/screenshots/rides.jpg) | ![Ride details](docs/screenshots/ride-details.jpg) |

| Project goals (assign, complete, track progress) | Dashboard: my joined rides |
|---|---|
| ![Goals](docs/screenshots/goals.jpg) | ![Dashboard](docs/screenshots/dashboard.jpg) |

| Roommate finder | Learning partners & projects |
|---|---|
| ![Roommates](docs/screenshots/roommates.jpg) | ![Learners](docs/screenshots/learners.jpg) |

| Project details | Create a ride |
|---|---|
| ![Project](docs/screenshots/project.jpg) | ![Create ride](docs/screenshots/create-ride.jpg) |

You can also try the [live demo](https://peerpal-rho.vercel.app) directly.

---

## 8. Testing, Debugging & Fixes

Bugs found and fixed while testing:

| Problem | Fix |
|---|---|
| An expired or forged JWT returned **500** instead of 401 | `errorMiddleware` now maps `JsonWebTokenError` / `TokenExpiredError` to 401 |
| Malformed ids (e.g. `/ride/get/123`) reached Mongoose and the Mongoose `ValidationError` surfaced as 500 | Added an `isMongoId` validator on every `:id` ride and goal route, and mapped Mongoose `ValidationError` to 400 |
| Invalid JSON bodies and oversized uploads returned 500 | Mapped to 400 with readable messages |
| Unknown routes returned Express's HTML page | Added a JSON `notFound` handler |
| Ride creation rejected **free rides** (`!prizePerPerson` treats `0` as missing) | Check `== null` instead |
| Ride creation had no type/range validation (negative seats, text prices) | Added `newRideValidator` (seats 1–20, price ≥ 0, ISO date, 10-digit phone) |
| Signup uploaded the avatar **before** checking for a duplicate email, leaving orphaned files | Check for duplicates first |
| Signup accepted any email or password | Added email format and 6+ character password rules |
| Missing avatar returned 500 | Returns 400 |
| Login used **404** for a wrong password and wrong status for unverified accounts | 401 for bad credentials, 403 for unverified |
| OTP check compared a stored string with a possibly numeric body value, and logged the OTP to the console | Compare as strings and remove the log |
| A failed message save inside a Socket.io handler `throw`-ed, an unhandled rejection that crashes Node | Log the error instead |
| A DB connection failure threw inside a `.catch`, an unhandled rejection | Log a clear message and exit |
| "Not authorized" on others' rides returned 401 (meaning *not logged in*) | Changed to 403 |
| **Refreshing any page logged the user out.** Auth state lived only in Redux memory and was never restored from the still-valid cookie | On startup the app calls `GET /user/me` (`fetchCurrentUser` thunk) and waits for it before routing |
| **The Goals page was a front-end mock** (hardcoded `dummyGroups`; nothing reached the API or survived a refresh) | Rewrote `GoalsSection` on the real RTK Query hooks: lists created and joined projects; creator adds, assigns and deletes goals; assignees mark them done; progress chart from live data |
| **"My Rides → Joined" and "My Roommates" were always empty.** The API returned `data`, the UI read `rides` / `roommates` | Return consistent keys and add regression tests |
| Project member avatars were broken (`String(member.avatar)` rendered `"[object Object]"`) | Use `member.avatar.url`, sized as a round thumbnail |
| Profile menu links were broken: "My Learning Requests" went to a missing route (404), and "My Ride/Roommate Requests" opened empty mock pages | The dashboard accepts `?section=`; links and old URLs redirect there, and the mock pages are removed |
| Footer said "Powered by PayPal"; roommate rent showed `$` while the rest of the app uses `₹` | Fixed copy and currency |

---

## 9. Known Limitations

- **The chat UI is not wired to the backend yet.** The chat REST endpoints (`/api/v1/chat/*`) and Socket.io events (new message, typing, online users) are implemented server-side, but `ChatSection.tsx`, `CreateGroup.tsx`, `GroupList.tsx` and `GroupSettings.tsx` still render placeholder data, and `SocketProvider` isn't mounted in the app.
- **Goal reads aren't restricted to project members.** Any logged-in user who knows a project id can list its goals; creating, completing and deleting goals are permission-checked.
- **Real-time features need a long-running server.** On Vercel the API runs as a serverless function, which can't keep WebSocket connections open. Socket.io works when the backend runs with `npm run dev`/`npm start` on a normal host.
- **Email verification is off in the live demo** (no email provider configured), so new accounts are verified instantly.
- **Admin auth uses a single shared secret key**, not per-admin accounts.
- **Automated tests cover the backend's auth, ride, roommate-listing and goal workflows.** Learner-request and chat endpoints don't have their own tests yet, and there are no frontend component tests. The frontend was checked by hand in the browser.
- Some legacy naming remains (`prizePerPerson` for price, the `chattu-token` cookie, the `dashbaordSection` folder). Renaming would mean a coordinated frontend/backend/DB migration.

---

## 10. AI Development Experience

**Tool used:** [Claude Code](https://claude.com/claude-code), an AI coding agent, used to audit, harden and test PeerPal for this assessment.

**Code0 was not used.** The brief asked for the Code0 VS Code extension. I chose to be transparent about the tool I actually used rather than describe Code0 usage that didn't happen.

**How I worked with it:** I set the goals (meet the assessment requirements, fix what's broken, prove it works) and made the calls when the plan changed. The agent read the codebase, proposed and made changes, and checked each one by running the automated tests, a production build and the app in a browser. Every change is in two commits on `main` (`d1c7b28`, `bafa9af`), so each one can be reviewed line by line.

### Task 1: Auditing the API and hardening validation and error handling
- **What was asked:** Review the backend against the brief's requirements ("validations and error handling") and fix the gaps.
- **How it helped:** Found that invalid or expired JWTs, malformed ids, bad JSON and oversized uploads all returned **500**. It also found that free rides (price `0`) were rejected, and that signup uploaded the avatar before checking for a duplicate email. It added express-validator rules, error-type mapping in `errorMiddleware`, a JSON 404 handler and a health endpoint.
- **What was verified:** Each fix is covered by an automated test (see §6). One suspected bug, a "duplicate join" via `Array.includes` on ObjectIds, was **checked and rejected**: a quick script showed that Mongoose arrays cast strings to ObjectIds, so the original code was correct and the change was reverted.
- **Outcome:** Consistent 400/401/403/404 responses with readable messages, and no crashes from unhandled promise rejections.

### Task 2: Building an automated test suite
- **What was asked:** Test the major workflows and validate API responses and database operations.
- **How it helped:** Set up `node:test` + Supertest + `mongodb-memory-server`, so the tests run against a throwaway in-memory MongoDB. External services (Cloudinary, email, Gemini) are switched off by setting blank env vars *before* `app.js` is imported, because dotenv never overwrites existing variables.
- **What was verified:** All 26 tests pass. They include database-level assertions, such as the password being stored as a bcrypt hash and ride member counts after a join.
- **Outcome:** `npm test` covers auth, rides, roommate listings and project goals.

### Task 3: Finding bugs by running the real app
- **What was asked:** Capture real, logged-in screenshots for the README.
- **How it helped:** It ran the app locally on a separate demo database with seeded data, and found bugs that only show up in the UI:
  - **Refreshing any page logged the user out:** Redux state was never restored from the auth cookie.
  - **The Goals page was a front-end mock** with hardcoded data.
  - **"My Rides → Joined" and "My Roommates" were always empty:** the API returned `data`, but the UI read `rides` / `roommates`.
  - Broken member avatars, broken profile-menu links (one was a 404), and a "Powered by PayPal" footer typo.
- **What was verified:** Each fix was checked in the browser: a full page reload stays logged in; a goal was created, assigned and completed through the UI; the Joined tab shows the joined ride. Regression tests were added for the API-shape bugs, and TypeScript and the production build pass.
- **Outcome:** The core workflows work end to end, and the README screenshots come from that verified run.

### Task 4: Deployment and documentation
- **What was asked:** Make the repo submission-ready.
- **How it helped:** Rewrote this README against the submission checklist, redeployed both Vercel projects, and confirmed the live API serves the new code and connects to the database.
- **Outcome:** The live demo and this repo match.

### Reflection
The agent was fastest at breadth: auditing many files, writing tests, and reproducing bugs in a real browser. It also made mistakes that verification caught: the rejected "duplicate join" bug, a screenshot approach that produced blank images and was replaced, and a test glob that needed fixing on Windows. That is why every change was tied to a passing test or a browser check rather than accepted as written. The chat feature is still a placeholder and is listed honestly under §9.

---

## License

MIT
