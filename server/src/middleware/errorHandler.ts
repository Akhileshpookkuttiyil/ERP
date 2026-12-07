import { ErrorRequestHandler } from "express";

export const errorHandler: ErrorRequestHandler = (err, _req, res, next) => {
  if (res.headersSent) return next(err);
  const status = err?.status;
  if (Number.isInteger(status) && status >= 400 && status < 500) {
    res.status(status).json({ message: "Invalid request body" });
    return;
  }
  res.status(500).json({ message: "Internal server error" });
};
