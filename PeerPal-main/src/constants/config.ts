//@ts-ignore
// Dev talks to the local backend. Production calls its own /api, which vercel.json proxies to the backend.
export const server =
  process.env.REACT_APP_SERVER ||
  (process.env.NODE_ENV === "development" ? "http://localhost:5000" : "");
