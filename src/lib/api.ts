import { NextResponse } from 'next/server';

export type FieldErrors = Record<string, string>;

export function ok<T extends Record<string, unknown>>(data: T, status = 200) {
  return NextResponse.json({ ok: true, ...data }, { status });
}

export function fail(status: number, code: string, message: string, fieldErrors?: FieldErrors) {
  return NextResponse.json(
    {
      ok: false,
      error: {
        code,
        message,
        ...(fieldErrors ? { fieldErrors } : {}),
      },
    },
    { status },
  );
}

/** Logs the real error on the server and returns a safe message to the client. */
export function serverError(context: string, error: unknown) {
  console.error(`[${context}]`, error);
  return fail(500, 'internal_error', 'Something went wrong. Try again.');
}
