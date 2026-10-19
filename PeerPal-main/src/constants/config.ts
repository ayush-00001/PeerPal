//@ts-ignore
// The dev server talks to the local backend; production builds keep the hosted one.
export const server =
  process.env.REACT_APP_SERVER ||
  (process.env.NODE_ENV === "development"
    ? "http://localhost:5000"
    : "https://peerpal-backend.onrender.com");
