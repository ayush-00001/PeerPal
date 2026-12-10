import { envMode } from "../app.js";

const errorMiddleware = (err, req, res, next) => {
  err.message ||= "Internal Server Error";
  err.statusCode ||= 500;

  if (err.code === 11000) {
    const error = Object.keys(err.keyPattern).join(",");
    err.message = `Duplicate field - ${error}`;
    err.statusCode = 400;
  }

  if (err.name === "JsonWebTokenError" || err.name === "TokenExpiredError") {
    err.message = "Session invalid or expired, please login again";
    err.statusCode = 401;
  }

  if (err.name === "ValidationError" && err.errors) {
    err.message = Object.values(err.errors).map((e) => e.message).join(", ");
    err.statusCode = 400;
  }

  // Malformed JSON body sent by the client
  if (err.type === "entity.parse.failed") {
    err.message = "Invalid JSON in request body";
    err.statusCode = 400;
  }

  if (err.code === "LIMIT_FILE_SIZE") {
    err.message = "File too large (max 5 MB)";
    err.statusCode = 400;
  }

  if (err.name === "CastError") {
    const errorPath = err.path;
    err.message = `Invalid Format of ${errorPath}`;
    err.statusCode = 400;
  }

  const response = {
    success: false,
    message: err.message,
  };

  if (envMode === "DEVELOPMENT") {
    response.error = err;
  }

  if (err.statusCode >= 500 && envMode !== "TEST") console.error(err);

  return res.status(err.statusCode).json(response);
};

const TryCatch = (passedFunc) => async (req, res, next) => {
  try {
    await passedFunc(req, res, next);
  } catch (error) {
    next(error);
  }
};

// Catch-all for unknown routes so clients get JSON instead of Express's HTML page
const notFound = (req, res) =>
  res.status(404).json({ success: false, message: `Route not found: ${req.method} ${req.originalUrl}` });

export { errorMiddleware, TryCatch, notFound };
