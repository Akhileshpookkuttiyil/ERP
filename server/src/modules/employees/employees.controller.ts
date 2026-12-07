import { Request, Response } from "express";
import { createEmployee, listEmployees } from "./employees.service";
import { validateEmployee } from "./employees.validation";

export async function create(req: Request, res: Response) {
  const input = validateEmployee(req.body);
  if (typeof input === "string") {
    res.status(400).json({ message: input });
    return;
  }
  const employee = await createEmployee(input);
  if (!employee) {
    res.status(409).json({ message: "Email already in use" });
    return;
  }
  res.status(201).json({ employee });
}

export async function list(_req: Request, res: Response) {
  res.json({ employees: await listEmployees() });
}
