import mongoose from "mongoose";

export function connectDb(uri: string) {
  return mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
}
