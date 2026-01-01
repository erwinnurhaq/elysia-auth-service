import { Elysia } from 'elysia';
import cors from '@elysiajs/cors';
import { jwt } from '@elysiajs/jwt';
import { ACCESS_TOKEN_OPTIONS, APP_CONFIG, CSRF_TOKEN_OPTIONS, REFRESH_TOKEN_OPTIONS } from './config';
import { sanitizeIP } from './utils';
import { logger } from './logger';
import { RequestError, UnauthorizedError } from './errors';

export const globalCors = cors({
  origin: APP_CONFIG.CORS_ORIGIN,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
  allowedHeaders: ['Content-Type'],
  maxAge: 24 * 60 * 60 * 1000, // Cache preflight for 24 hours
});

export const ipGetter = new Elysia({ name: 'ip-getter' }).derive({ as: 'global' }, ({ request }) => {
  const forwarded = request.headers.get('x-forwarded-for');
  const realIp = request.headers.get('x-real-ip');
  const rawIp = forwarded?.split(',')[0].trim() || realIp || 'unknown';
  const ip = sanitizeIP(rawIp);
  const startTime = Date.now();

  return { ip, startTime };
});

export const globalRequestLogger = new Elysia({ name: 'global-request-logger' })
  .use(ipGetter)
  .onAfterHandle({ as: 'global' }, ({ request, set, ip, startTime }) => {
    const duration = Date.now() - startTime;
    const path = new URL(request.url).pathname;
    const statusCode = typeof set.status === 'number' ? set.status : 200;
    const statusString = typeof set.status === 'string' ? set.status : undefined;
    logger.logRequest(request.method, path, ip, statusCode, statusString, duration);
  });

export const globalErrorHandler = new Elysia({ name: 'global-error-handler' })
  .error({
    UNAUTHORIZED: UnauthorizedError,
    BAD_REQUEST: RequestError,
  })
  .onError({ as: 'global' }, ({ code, error, set, request }) => {
    const path = new URL(request.url).pathname;

    logger.error('Request error', error, {
      code,
      path,
      method: request.method,
    });

    // Custom errors

    if (code === 'UNAUTHORIZED' || code === 'BAD_REQUEST') {
      set.status = error.status;
      return {
        success: false,
        error: 'Request error',
        message: error.message,
      };
    }

    // Default errors

    if (code === 'VALIDATION') {
      set.status = 400;
      return {
        success: false,
        error: 'Validation error',
        message: 'Invalid request data',
      };
    }

    if (code === 'NOT_FOUND') {
      set.status = 404;
      return {
        success: false,
        error: 'Not found',
        message: 'The requested resource was not found',
      };
    }

    if (code === 'PARSE') {
      set.status = 400;
      return {
        success: false,
        error: 'Parse error',
        message: 'Invalid JSON format',
      };
    }

    if (code === 'UNKNOWN') {
      set.status = 500;
      return {
        success: false,
        error: 'Internal server error',
        message: 'An unexpected error occurred',
      };
    }

    // Default error response (don't leak error details)
    set.status = 500;
    return {
      success: false,
      error: 'Internal server error',
      message: 'Something went wrong',
    };
  });

export const authPlugin = new Elysia({ name: 'auth-plugin' })
  .use(
    jwt({
      name: 'accessJwt',
      secret: APP_CONFIG.JWT_ACCESS_SECRET,
      exp: '15m',
    })
  )
  .use(
    jwt({
      name: 'refreshJwt',
      secret: APP_CONFIG.JWT_REFRESH_SECRET,
      exp: '7d',
    })
  )
  .derive({ as: 'global' }, ({ request, accessJwt, refreshJwt, cookie: { accessToken, refreshToken, csrfToken } }) => {
    const verifyAccessToken = async () => accessJwt.verify(accessToken.value as string);
    const verifyRefreshToken = async () => refreshJwt.verify(refreshToken.value as string);
    const validateUser = async () => {
      const payload = await verifyAccessToken();
      const header = request.headers.get('x-csrf-token');
      if (!payload || !header || header !== csrfToken.value) return null;
      return payload;
    };
    const setAccessToken = async (payload: { sub: string; tokenVersion: string }) => {
      const token = await accessJwt.sign(payload);
      accessToken.set({ value: token, ...ACCESS_TOKEN_OPTIONS });
      return token;
    };
    const setRefreshToken = async (payload: { sub: string; tokenVersion: string }) => {
      const token = await refreshJwt.sign(payload);
      refreshToken.set({ value: token, ...REFRESH_TOKEN_OPTIONS });
      return token;
    };
    const setCsrfToken = async () => {
      const token = crypto.randomUUID();
      csrfToken.set({ value: token, ...CSRF_TOKEN_OPTIONS });
      return token;
    };
    const clearToken = () => {
      refreshToken.remove();
      accessToken.remove();
      csrfToken.remove();
    };

    return {
      verifyAccessToken,
      verifyRefreshToken,
      validateUser,
      setAccessToken,
      setRefreshToken,
      setCsrfToken,
      clearToken,
    };
  })
  .macro('auth', {
    async resolve({ validateUser }) {
      const data = await validateUser();
      if (!data) throw new UnauthorizedError();
      return { user: data };
    },
  });

export const protectedRoutePlugin = new Elysia({ name: 'protected-route-plugin' })
  .use(authPlugin)
  .derive({ as: 'scoped' }, async ({ validateUser }) => {
    const data = await validateUser();
    if (!data) throw new UnauthorizedError();
    return { user: data };
  });
