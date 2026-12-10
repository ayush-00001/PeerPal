import express from "express";
import { isAuthenticated } from "../middlewares/auth.js";
import {
  createGoal,
  deleteGoal,
  updateGoal,
  markGoalAsCompleted,
  getProjectGoals,
  getUserAssignedGoals,
  getGoal,
  getProjectCompletedGoals,
  getProjectPendingGoals,
} from "../controllers/goals.js";
import { mongoIdValidator, newGoalValidator, validateHandler } from "../lib/validators.js";

const app = express.Router();
const validId = [mongoIdValidator(), validateHandler];

app.use(isAuthenticated);
app.post("/new", newGoalValidator(), validateHandler, createGoal);
app.get("/my/:id", validId, getUserAssignedGoals);
app.get("/all/:id", validId, getProjectGoals);
app.get("/completed/:id", validId, getProjectCompletedGoals);
app.get("/pending/:id", validId, getProjectPendingGoals);
app.put("/done/:id", validId, markGoalAsCompleted);
app.route("/:id").all(validId).get(getGoal).put(updateGoal).delete(deleteGoal);

export default app;
