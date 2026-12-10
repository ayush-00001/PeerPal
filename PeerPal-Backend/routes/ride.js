import express from "express";
import { isAuthenticated } from "../middlewares/auth.js";
import {
  deleteRideRequest,
  editRideRequest,
  friendsOtherThanRideMembers,
  getAllDestination,
  getAllRideRequests,
  getAllSource,
  getAllUserJoinedRides,
  getAllUserRides,
  getRideRequest,
  joinRide,
  leaveRide,
  newRideRequest,
  removeMemberFromRide,
} from "../controllers/ride.js";
import { mongoIdValidator, newRideValidator, validateHandler } from "../lib/validators.js";

const app = express.Router();
const validId = [mongoIdValidator(), validateHandler];

// Public routes
app.get("/all", getAllRideRequests);
app.get("/source", getAllSource);
app.get("/destination", getAllDestination);
app.get("/get/:id", validId, getRideRequest);

// Routes below require a logged-in user
app.use(isAuthenticated);
app.post("/new", newRideValidator(), validateHandler, newRideRequest);
app.put("/remove/:id", validId, removeMemberFromRide);
app.get("/my", getAllUserRides);
app.get("/joined", getAllUserJoinedRides);
app.put("/join/:id", validId, joinRide);
app.get("/other-members/:id", validId, friendsOtherThanRideMembers);
app.get("/leave/:id", validId, leaveRide);
app.route("/:id").all(validId).put(editRideRequest).delete(deleteRideRequest);

export default app;
