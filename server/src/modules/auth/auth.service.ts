import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { publicProfile, User } from "../../models/User";
import { hashPassword } from "./auth.password";

export async function activateEmployee(email: string, password: string) {
  const passwordHash = await hashPassword(password);
  const result = await User.updateOne(
    { email, role: "employee", status: "pending" },
    { $set: { passwordHash, status: "active" } },
    { upsert: false, runValidators: true }
  );
  return result.modifiedCount === 1;
}

export async function verifyCredentials(email: string, password: string, secret: string) {
  const account = await User.findOne({ email, status: "active" }).select("+passwordHash");
  if (!account?.passwordHash || bcrypt.truncates(password)) return null;
  if (!await bcrypt.compare(password, account.passwordHash)) return null;

  const user = publicProfile(account);
  const token = jwt.sign({}, secret, { algorithm: "HS256", subject: user.id, expiresIn: "1h" });
  return { token, user };
}
