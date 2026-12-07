import { HydratedDocument, InferSchemaType, model, Schema } from "mongoose";

const userSchema = new Schema({
  name: { type: String, trim: true, required: true },
  email: { type: String, trim: true, lowercase: true, required: true, unique: true },
  department: { type: String, trim: true },
  designation: { type: String, trim: true },
  role: { type: String, enum: ["superadmin", "employee"], required: true },
  status: { type: String, enum: ["pending", "active"], required: true },
  passwordHash: {
    type: String,
    select: false,
    required(this: { status: string }) { return this.status === "active"; }
  }
}, { timestamps: true });

type UserFields = InferSchemaType<typeof userSchema>;
export type UserDocument = HydratedDocument<UserFields>;
export type PublicProfile = Pick<UserFields, "name" | "email" | "role" | "status"> & { id: string };

export const User = model("User", userSchema);

export function publicProfile(user: UserDocument): PublicProfile {
  const { _id, name, email, role, status } = user;
  return { id: _id.toString(), name, email, role, status };
}
