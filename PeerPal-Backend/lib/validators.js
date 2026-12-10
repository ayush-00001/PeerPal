import { body, param, validationResult } from "express-validator";
import { ErrorHandler } from "../utils/utility.js";

const validateHandler = (req, res, next) => {
  const errors = validationResult(req);

  const errorMessages = errors
    .array()
    .map((error) => error.msg)
    .join(", ");

  if (errors.isEmpty()) return next();
  else next(new ErrorHandler(errorMessages, 400));
};

const registerValidator = () => [
  body("name").trim().notEmpty().withMessage("Please Enter Name")
    .isLength({ max: 50 }).withMessage("Name must be at most 50 characters"),
  body("email").trim().notEmpty().withMessage("Please Enter Email")
    .isEmail().withMessage("Please Enter a valid Email"),
  body("password").notEmpty().withMessage("Please Enter Password")
    .isLength({ min: 6 }).withMessage("Password must be at least 6 characters"),
];

const loginValidator = () => [
  body("email").trim().notEmpty().withMessage("Please Enter Email")
    .isEmail().withMessage("Please Enter a valid Email"),
  body("password", "Please Enter Password").notEmpty(),
];

// Rejects malformed MongoDB ids in the URL before they reach a query
const mongoIdValidator = () => [
  param("id", "Invalid ID format").isMongoId(),
];

const newRideValidator = () => [
  body("source").trim().notEmpty().withMessage("Please Enter Source"),
  body("destination").trim().notEmpty().withMessage("Please Enter Destination"),
  body("prizePerPerson").isFloat({ min: 0 }).withMessage("Price per person must be a number >= 0"),
  body("seats").isInt({ min: 1, max: 20 }).withMessage("Seats must be a whole number between 1 and 20"),
  body("description").trim().notEmpty().withMessage("Please Enter Description"),
  body("date").isISO8601().withMessage("Invalid Date format. Use YYYY-MM-DD."),
  body("contactNumber").optional({ values: "falsy" })
    .matches(/^\d{10}$/).withMessage("Contact number must be 10 digits"),
];

const newGoalValidator = () => [
  body("projectId", "Invalid Project ID").isMongoId(),
  body("title").trim().notEmpty().withMessage("Please Enter Title"),
  body("description").trim().notEmpty().withMessage("Please Enter Description"),
  body("assignedTo").optional().isArray().withMessage("assignedTo must be an array"),
];

const newGroupValidator = () => [
  body("name", "Please Enter Name").notEmpty(),
  body("members")
    .notEmpty()
    .withMessage("Please Enter Members")
    .isArray({ min: 2, max: 100 })
    .withMessage("Members must be 2-100"),
];

const addMemberValidator = () => [
  body("chatId", "Please Enter Chat ID").notEmpty(),
  body("members")
    .notEmpty()
    .withMessage("Please Enter Members")
    .isArray({ min: 1, max: 97 })
    .withMessage("Members must be 1-97"),
];

const removeMemberValidator = () => [
  body("chatId", "Please Enter Chat ID").notEmpty(),
  body("userId", "Please Enter User ID").notEmpty(),
];

const sendAttachmentsValidator = () => [
  body("chatId", "Please Enter Chat ID").notEmpty(),
];

const chatIdValidator = () => [param("id", "Please Enter Chat ID").notEmpty()];

const changeAdminValidator = () => [
  param("id", "Please Enter Chat ID").notEmpty(),
  body("userId", "Please Enter User ID").notEmpty(),
];

const renameValidator = () => [
  param("id", "Please Enter Chat ID").notEmpty(),
  body("name", "Please Enter New Name").notEmpty(),
];

const sendRequestValidator = () => [
  body("userId", "Please Enter User ID").notEmpty(),
];

const acceptRequestValidator = () => [
  body("requestId", "Please Enter Request ID").notEmpty(),
  body("accept")
    .notEmpty()
    .withMessage("Please Add Accept")
    .isBoolean()
    .withMessage("Accept must be a boolean"),
];

const adminLoginValidator = () => [
  body("secretKey", "Please Enter Secret Key").notEmpty(),
];

export {
  acceptRequestValidator,
  addMemberValidator,
  adminLoginValidator,
  chatIdValidator,
  loginValidator,
  newGroupValidator,
  registerValidator,
  removeMemberValidator,
  renameValidator,
  sendAttachmentsValidator,
  sendRequestValidator,
  validateHandler,
  changeAdminValidator,
  mongoIdValidator,
  newRideValidator,
  newGoalValidator,
};
