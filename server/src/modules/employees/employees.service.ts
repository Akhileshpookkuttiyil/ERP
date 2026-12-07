import mongoose from "mongoose";
import { publicProfile, PublicProfile, User, UserDocument } from "../../models/User";
import { EmployeeInput } from "./employees.validation";

type EmployeeProfile = PublicProfile & { department?: string; designation?: string };

function employeeProfile(user: UserDocument): EmployeeProfile {
  return {
    ...publicProfile(user),
    department: user.department ?? undefined,
    designation: user.designation ?? undefined
  };
}

export async function createEmployee(input: EmployeeInput) {
  try {
    const user = await User.create({ ...input, role: "employee", status: "pending" });
    return employeeProfile(user);
  } catch (error) {
    if (error instanceof mongoose.mongo.MongoServerError && error.code === 11000) return null;
    throw error;
  }
}

export async function listEmployees() {
  const users = await User.find({ role: "employee" }).sort({ createdAt: -1, _id: -1 });
  return users.map(employeeProfile);
}
