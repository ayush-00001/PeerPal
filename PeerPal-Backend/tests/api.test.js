// Integration tests for PeerPal's main workflows: auth, validation, error handling and rides.
// Runs against an in-memory MongoDB, so no real database or external services are touched.
import { test, before, after, describe } from "node:test";
import assert from "node:assert/strict";

// Must be set before app.js is imported: dotenv never overrides variables that already exist,
// so blank values here disable Cloudinary, Resend, Blob and Gemini even if .env defines them.
process.env.NODE_ENV = "TEST";
process.env.JWT_SECRET = "test-secret";
for (const key of [
  "CLOUDINARY_CLOUD_NAME",
  "CLOUDINARY_API_KEY",
  "CLOUDINARY_API_SECRET",
  "RESEND_KEY",
  "BLOB_READ_WRITE_TOKEN",
  "GEMINI_API_KEY",
]) {
  process.env[key] = "";
}

const { MongoMemoryServer } = await import("mongodb-memory-server");
const { default: mongoose } = await import("mongoose");
const { default: request } = await import("supertest");
const { default: app } = await import("../app.js");
const { Ride } = await import("../models/ride.js");
const { User } = await import("../models/user.js");

let mongod;

before(async () => {
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri(), { dbName: "PeerPal" });
});

after(async () => {
  await mongoose.disconnect();
  await mongod.stop();
});

// 1x1 PNG used as the signup avatar
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
  "base64"
);

const signup = (fields, withAvatar = true) => {
  const req = request(app).post("/api/v1/user/new");
  for (const [k, v] of Object.entries(fields)) req.field(k, v);
  if (withAvatar) req.attach("avatar", PNG, { filename: "a.png", contentType: "image/png" });
  return req;
};

// Pulls the auth cookie out of a response so later requests can act as that user
const authCookie = (res) => res.headers["set-cookie"].find((c) => c.startsWith("chattu-token="));

const futureDate = () => new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

describe("server basics", () => {
  test("health check reports ok and a connected DB", async () => {
    const res = await request(app).get("/api/v1/health");
    assert.equal(res.status, 200);
    assert.equal(res.body.status, "ok");
    assert.equal(res.body.db, "connected");
  });

  test("unknown routes return a JSON 404", async () => {
    const res = await request(app).get("/api/v1/does-not-exist");
    assert.equal(res.status, 404);
    assert.equal(res.body.success, false);
  });

  test("malformed JSON body returns 400, not 500", async () => {
    const res = await request(app)
      .post("/api/v1/user/login")
      .set("Content-Type", "application/json")
      .send('{"email": ');
    assert.equal(res.status, 400);
    assert.match(res.body.message, /Invalid JSON/);
  });
});

describe("auth workflow", () => {
  const alice = { name: "Alice", email: "alice@test.dev", password: "secret123" };
  let cookie;

  test("signup rejects missing fields, bad email and short password", async () => {
    const res = await signup({ name: "", email: "not-an-email", password: "123" });
    assert.equal(res.status, 400);
    assert.match(res.body.message, /Please Enter Name/);
    assert.match(res.body.message, /valid Email/);
    assert.match(res.body.message, /at least 6 characters/);
  });

  test("signup without an avatar returns 400", async () => {
    const res = await signup(alice, false);
    assert.equal(res.status, 400);
    assert.match(res.body.message, /Avatar/);
  });

  test("signup creates a verified user, sets a cookie and never returns the password", async () => {
    const res = await signup(alice);
    assert.equal(res.status, 201);
    assert.equal(res.body.user.email, alice.email);
    assert.equal(res.body.user.isVerified, true);
    assert.equal(res.body.user.password, undefined);
    assert.ok(authCookie(res));

    // Database check: password is stored hashed, not in plain text
    const stored = await User.findOne({ email: alice.email }).select("+password");
    assert.ok(stored.password.startsWith("$2"));
    assert.notEqual(stored.password, alice.password);
  });

  test("duplicate email is rejected", async () => {
    const res = await signup(alice);
    assert.equal(res.status, 400);
    assert.match(res.body.message, /already exists/);
  });

  test("login with a wrong password returns 401", async () => {
    const res = await request(app)
      .post("/api/v1/user/login")
      .send({ email: alice.email, password: "wrong-password" });
    assert.equal(res.status, 401);
  });

  test("login with valid credentials succeeds", async () => {
    const res = await request(app)
      .post("/api/v1/user/login")
      .send({ email: alice.email, password: alice.password });
    assert.equal(res.status, 200);
    cookie = authCookie(res);
    assert.ok(cookie);
  });

  test("protected route: 401 without cookie, 401 with a forged token, 200 with a real one", async () => {
    const none = await request(app).get("/api/v1/user/me");
    assert.equal(none.status, 401);

    const forged = await request(app).get("/api/v1/user/me").set("Cookie", "chattu-token=forged.jwt.value");
    assert.equal(forged.status, 401);

    const ok = await request(app).get("/api/v1/user/me").set("Cookie", cookie);
    assert.equal(ok.status, 200);
    assert.equal(ok.body.user.email, alice.email);
  });
});

describe("roommate listings", () => {
  test("a user's own listings are returned under `roommates`", async () => {
    const cookie = authCookie(await signup({ name: "Rita", email: "rita@test.dev", password: "secret123" }));
    const created = await request(app)
      .post("/api/v1/roommate/new")
      .set("Cookie", cookie)
      .send({ location: "Hauz Khas", description: "2BHK near campus", rent: 9500 });
    assert.equal(created.status, 200);

    // Regression: this endpoint used to respond with `data`, so "My Roommates" was always empty
    const mine = await request(app).get("/api/v1/roommate/my").set("Cookie", cookie);
    assert.equal(mine.status, 200);
    assert.equal(mine.body.roommates.length, 1);
    assert.equal(mine.body.roommates[0].location, "Hauz Khas");
  });
});

describe("ride sharing workflow", () => {
  let creatorCookie;
  let riderCookie;
  let rideId;

  before(async () => {
    creatorCookie = authCookie(await signup({ name: "Carol", email: "carol@test.dev", password: "secret123" }));
    riderCookie = authCookie(await signup({ name: "Rick", email: "rick@test.dev", password: "secret123" }));
  });

  const ride = (overrides = {}) => ({
    source: "Delhi",
    destination: "Chandigarh",
    prizePerPerson: 500,
    seats: 3,
    description: "Morning drive, AC car",
    date: futureDate(),
    ...overrides,
  });

  test("creating a ride requires login", async () => {
    const res = await request(app).post("/api/v1/ride/new").send(ride());
    assert.equal(res.status, 401);
  });

  test("invalid ride data is rejected with field messages", async () => {
    const res = await request(app)
      .post("/api/v1/ride/new")
      .set("Cookie", creatorCookie)
      .send(ride({ seats: 0, prizePerPerson: -5, date: "tomorrow", contactNumber: "12" }));
    assert.equal(res.status, 400);
    assert.match(res.body.message, /Seats/);
    assert.match(res.body.message, /Price/);
    assert.match(res.body.message, /Date/);
    assert.match(res.body.message, /Contact number/);
  });

  test("a valid ride is created and saved", async () => {
    const res = await request(app).post("/api/v1/ride/new").set("Cookie", creatorCookie).send(ride());
    assert.equal(res.status, 201);
    rideId = res.body.ride._id;

    const saved = await Ride.findById(rideId);
    assert.equal(saved.source, "Delhi");
    assert.equal(saved.members.length, 0);
  });

  test("a free ride (price 0) is allowed", async () => {
    const res = await request(app)
      .post("/api/v1/ride/new")
      .set("Cookie", creatorCookie)
      .send(ride({ prizePerPerson: 0 }));
    assert.equal(res.status, 201);
  });

  test("rides are listed publicly", async () => {
    const res = await request(app).get("/api/v1/ride/all");
    assert.equal(res.status, 200);
    assert.ok(res.body.rides.some((r) => r._id === rideId));
  });

  test("malformed ride id returns 400, unknown id returns 404", async () => {
    const bad = await request(app).get("/api/v1/ride/get/123");
    assert.equal(bad.status, 400);

    const missing = await request(app).get(`/api/v1/ride/get/${new mongoose.Types.ObjectId()}`);
    assert.equal(missing.status, 404);
  });

  test("creator cannot join their own ride", async () => {
    const res = await request(app).put(`/api/v1/ride/join/${rideId}`).set("Cookie", creatorCookie);
    assert.equal(res.status, 400);
  });

  test("another user can join once; a second join is rejected", async () => {
    const first = await request(app).put(`/api/v1/ride/join/${rideId}`).set("Cookie", riderCookie);
    assert.equal(first.status, 200);

    const second = await request(app).put(`/api/v1/ride/join/${rideId}`).set("Cookie", riderCookie);
    assert.equal(second.status, 400);
    assert.match(second.body.message, /already joined/);

    const saved = await Ride.findById(rideId);
    assert.equal(saved.members.length, 1);
  });

  test("joined and created ride lists are returned under `rides`", async () => {
    // Regression: /ride/joined used to respond with `data`, so the "Joined" tab was always empty
    const joined = await request(app).get("/api/v1/ride/joined").set("Cookie", riderCookie);
    assert.equal(joined.status, 200);
    assert.deepEqual(joined.body.rides.map((r) => r._id), [rideId]);

    const created = await request(app).get("/api/v1/ride/my").set("Cookie", creatorCookie);
    assert.equal(created.body.rides.length, 2);
  });

  test("only the creator can edit or delete a ride", async () => {
    const edit = await request(app)
      .put(`/api/v1/ride/${rideId}`)
      .set("Cookie", riderCookie)
      .send({ seats: 10 });
    assert.equal(edit.status, 403);

    const del = await request(app).delete(`/api/v1/ride/${rideId}`).set("Cookie", riderCookie);
    assert.equal(del.status, 403);

    const ownEdit = await request(app)
      .put(`/api/v1/ride/${rideId}`)
      .set("Cookie", creatorCookie)
      .send({ seats: 4 });
    assert.equal(ownEdit.status, 200);
    assert.equal((await Ride.findById(rideId)).seats, 4);
  });
});

describe("project goals workflow", () => {
  let lead, dev, outsider, projectId, goalId;

  before(async () => {
    const make = async (name) => {
      const res = await signup({ name, email: `${name.toLowerCase()}@goals.dev`, password: "secret123" });
      return { id: res.body.user._id, cookie: authCookie(res) };
    };
    lead = await make("Lena");
    dev = await make("Dev");
    outsider = await make("Otto");

    const res = await request(app)
      .post("/api/v1/project/new")
      .set("Cookie", lead.cookie)
      .send({ name: "Campus App", type: "group", teamSize: 3, members: [dev.id] });
    assert.equal(res.status, 201);
    projectId = (await request(app).get("/api/v1/project/my").set("Cookie", lead.cookie)).body.projects[0]._id;
  });

  test("goal creation validates its fields", async () => {
    const res = await request(app)
      .post("/api/v1/goal/new")
      .set("Cookie", lead.cookie)
      .send({ projectId: "not-an-id", title: "" });
    assert.equal(res.status, 400);
    assert.match(res.body.message, /Project ID/);
    assert.match(res.body.message, /Title/);
  });

  test("only the project creator can add goals", async () => {
    const res = await request(app)
      .post("/api/v1/goal/new")
      .set("Cookie", dev.cookie)
      .send({ projectId, title: "Sneaky goal", description: "should fail" });
    assert.equal(res.status, 403);
  });

  test("creator adds a goal assigned to a member", async () => {
    const res = await request(app)
      .post("/api/v1/goal/new")
      .set("Cookie", lead.cookie)
      .send({ projectId, title: "Build login", description: "JWT auth screens", assignedTo: [dev.id] });
    assert.equal(res.status, 201);
    goalId = res.body.goal._id;

    const list = await request(app).get(`/api/v1/goal/all/${projectId}`).set("Cookie", lead.cookie);
    assert.equal(list.body.goals.length, 1);
    assert.equal(list.body.goals[0].assignedTo[0].name, "Dev");
  });

  test("only an assignee can complete a goal, and only once", async () => {
    const byOutsider = await request(app).put(`/api/v1/goal/done/${goalId}`).set("Cookie", outsider.cookie);
    assert.equal(byOutsider.status, 403);

    const byAssignee = await request(app).put(`/api/v1/goal/done/${goalId}`).set("Cookie", dev.cookie);
    assert.equal(byAssignee.status, 200);

    const again = await request(app).put(`/api/v1/goal/done/${goalId}`).set("Cookie", dev.cookie);
    assert.equal(again.status, 400);

    const completed = await request(app).get(`/api/v1/goal/completed/${projectId}`).set("Cookie", lead.cookie);
    assert.equal(completed.body.goals.length, 1);
  });

  test("creator can delete a goal; it is removed from the project", async () => {
    const res = await request(app).delete(`/api/v1/goal/${goalId}`).set("Cookie", lead.cookie);
    assert.equal(res.status, 200);
    const list = await request(app).get(`/api/v1/goal/all/${projectId}`).set("Cookie", lead.cookie);
    assert.equal(list.body.goals.length, 0);
  });
});
