import { NextResponse, type NextRequest } from 'next/server';
import { GameRuleError } from './game';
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
  if (error instanceof GameRuleError) return NextResponse.json({ error: error.message }, { status: 400 });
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

type DbResult<T> = { data: T | null; error: { message: string; code?: string } | null };

/** Throws on a database error. Use for writes that return no rows. */
export function check({ error }: { error: { message: string; code?: string } | null }, conflictMessage?: string) {
  if (!error) return;
  if (error.code === '23505' && conflictMessage) throw new ApiError(409, conflictMessage);
  // Missing table or privileges: the database is behind supabase/schema.sql.
  if (error.code === 'PGRST205' || error.code === '42P01' || error.code === '42501') {
    console.error(error.message);
    throw new ApiError(503, 'La base de datos no está actualizada: ejecuta supabase/schema.sql en el SQL Editor de Supabase');
  }
  console.error(error.message);
  throw new ApiError(500, 'Error de base de datos');
}

export function unwrap<T>(result: DbResult<T>, conflictMessage?: string): T {
  check(result, conflictMessage);
  if (result.data === null) throw new ApiError(404, 'No encontrado');
  return result.data;
}

export async function jsonBody(req: NextRequest): Promise<Record<string, unknown>> {
  const body = await req.json().catch(() => null);
  if (typeof body !== 'object' || body === null) throw new ApiError(400, 'Solicitud no válida');
  return body as Record<string, unknown>;
}

export function parseId(value: unknown, what = 'Registro'): number {
  const id = typeof value === 'string' ? Number(value) : value;
  if (typeof id !== 'number' || !Number.isInteger(id) || id < 1) throw new ApiError(404, `${what} no encontrado`);
  return id;
}

export function parseText(value: unknown, field: string, max = 200): string {
  const text = typeof value === 'string' ? value.trim() : '';
  if (!text) throw new ApiError(400, `${field} es obligatorio`);
  if (text.length > max) throw new ApiError(400, `${field} admite máximo ${max} caracteres`);
  return text;
}

export function parseNumber(value: unknown, field: string): number {
  const number = typeof value === 'string' && value.trim() !== '' ? Number(value) : value;
  if (typeof number !== 'number' || !Number.isFinite(number)) throw new ApiError(400, `${field} debe ser un número`);
  return number;
}
