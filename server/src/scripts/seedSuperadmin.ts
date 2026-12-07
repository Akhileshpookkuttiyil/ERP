import enquirer from "enquirer";
import mongoose from "mongoose";
import { connectDb } from "../config/db";
import { ConfigurationError, mongoUri } from "../config/env";
import { User } from "../models/User";
import { hashPassword, validPassword } from "../modules/auth/auth.password";
import { isValidEmail, normalizeEmail } from "../modules/auth/auth.validation";

async function ask(type: "input" | "invisible", message: string, validate: (value: string) => true | string) {
  const { value } = await enquirer.prompt<{ value: string }>({ type, name: "value", message, validate });
  return value;
}

async function reportExisting(email: string) {
  const account = await User.findOne({ email }).select("role");
  if (!account) return false;
  if (account.role === "superadmin") {
    console.log("A superadmin with this email already exists.");
  } else {
    console.error("This email belongs to an employee.");
    process.exitCode = 1;
  }
  return true;
}

async function seed() {
  const uri = mongoUri();
  const name = (await ask("input", "Admin name", value => !!value.trim() || "Enter a name.")).trim();
  const email = normalizeEmail(await ask("input", "Admin email", value =>
    isValidEmail(value) || "Enter a valid email address."
  ));

  await connectDb(uri);
  await User.init(); // Ensure the unique email index exists before competing seeds can insert.
  if (await reportExisting(email)) return;

  const password = await ask("invisible", "Password", validPassword);
  await ask("invisible", "Confirm password", value => value === password || "Passwords must match.");
  const passwordHash = await hashPassword(password);
  try {
    await User.create({ name, email, passwordHash, role: "superadmin", status: "active" });
  } catch (error) {
    if (error instanceof mongoose.mongo.MongoServerError && error.code === 11000 && await reportExisting(email)) return;
    throw error;
  }
  console.log("Superadmin created.");
}

seed().finally(() => mongoose.disconnect()).catch((error: unknown) => {
  // Enquirer rejects with a string when the user cancels a prompt.
  if (typeof error === "string") {
    console.error("Seed cancelled.");
    process.exitCode = 130;
    return;
  }
  console.error(error instanceof ConfigurationError ? error.message : "Could not seed the superadmin. Check MongoDB connectivity and indexes.");
  process.exitCode = 1;
});
