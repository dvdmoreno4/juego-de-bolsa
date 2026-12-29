import { NextResponse, type NextRequest } from 'next/server';
import { isAuthConfigured, isValidSessionToken, SESSION_COOKIE } from './session';
import { supabaseAdmin } from './supabase';

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export function errorResponse(error: unknown) {
  if (error instanceof ApiError) return NextResponse.json({ error: error.message }, { status: error.status });
  console.error(error);
  return NextResponse.json({ error: 'Error interno del servidor' }, { status: 500 });
}

type Handler<Context> = (req: NextRequest, context: Context) => Promise<unknown>;

function wrap<Context>(handler: Handler<Context>, requireAdmin: boolean) {
  return async (req: NextRequest, context: Context) => {
    try {
      if (requireAdmin) {
        if (!isAuthConfigured()) throw new ApiError(503, 'Falta configurar ADMIN_PASSWORD y SESSION_SECRET');
        if (!isValidSessionToken(req.cookies.get(SESSION_COOKIE)?.value)) throw new ApiError(401, 'Sesión no válida');
      }
      const result = await handler(req, context);
      return result instanceof Response ? result : NextResponse.json(result ?? { ok: true });
    } catch (error) {
      return errorResponse(error);
    }
  };
}

/** Open route for advisors: no password, shared error handling. */
export const publicRoute = <Context>(handler: Handler<Context>) => wrap(handler, false);

/** Admin-only route: requires a valid admin session cookie. */
export const adminRoute = <Context>(handler: Handler<Context>) => wrap(handler, true);

export function db() {
  if (!supabaseAdmin) throw new ApiError(503, 'Falta configurar las claves de Supabase');
  return supabaseAdmin;
}

export async function jsonBody(req: NextRequest): Promise<Record<string, unknown>> {
  const body = await req.json().catch(() => null);
  if (typeof body !== 'object' || body === null) throw new ApiError(400, 'Solicitud no válida');
  return body as Record<string, unknown>;
}
