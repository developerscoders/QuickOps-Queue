import { runAssignment } from "@/lib/assignment/service";
import { ok, serverError } from "@/lib/api";
import { getDbHandle } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function POST() {
  try {
    const summary = runAssignment(getDbHandle());
    return ok({ ...summary });
  } catch (error) {
    return serverError("POST /api/assign", error);
  }
}
