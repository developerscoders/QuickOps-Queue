import { listRequests } from "@/lib/assignment/queries";
import { fail, ok, serverError } from "@/lib/api";
import { getDbHandle } from "@/lib/db";
import { createRequest } from "@/lib/requests/create";
import { collectFieldErrors, createRequestSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return ok({ requests: listRequests(getDbHandle()) });
  } catch (error) {
    return serverError("GET /api/requests", error);
  }
}

export async function POST(request: Request) {
  try {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return fail(400, "invalid_json", "Request body must be valid JSON.");
    }

    const parsed = createRequestSchema.safeParse(body);
    if (!parsed.success) {
      return fail(
        400,
        "validation_failed",
        "Please fix the highlighted fields.",
        collectFieldErrors(parsed.error),
      );
    }

    const created = createRequest(getDbHandle(), parsed.data);
    return ok({ request: created }, 201);
  } catch (error) {
    return serverError("POST /api/requests", error);
  }
}
