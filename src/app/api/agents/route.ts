import { listAgents } from "@/lib/assignment/queries";
import { AgentExistsError, createAgent } from "@/lib/agents/create";
import { fail, ok, serverError } from "@/lib/api";
import { getDbHandle } from "@/lib/db";
import { collectFieldErrors, createAgentSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return ok({ agents: listAgents(getDbHandle()) });
  } catch (error) {
    return serverError("GET /api/agents", error);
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

    const parsed = createAgentSchema.safeParse(body);
    if (!parsed.success) {
      return fail(
        400,
        "validation_failed",
        "Please fix the highlighted fields.",
        collectFieldErrors(parsed.error),
      );
    }

    const agent = createAgent(getDbHandle(), parsed.data);
    return ok({ agent }, 201);
  } catch (error) {
    if (error instanceof AgentExistsError) {
      return fail(409, "agent_exists", error.message);
    }
    return serverError("POST /api/agents", error);
  }
}
