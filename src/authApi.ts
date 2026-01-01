import { Elysia, t } from 'elysia';
import { authPlugin } from './middleware';
import { userCreateDTO, userLoginDTO, userResetPasswordDTO } from './types';
import { successResponse, sanitizeString, formatTimestamp, generatePin } from './utils';
import { userRepo } from './database';
import { UnauthorizedError } from './errors';
import { logger } from './logger';

export const authApi = new Elysia({
  name: 'auth-api',
  prefix: '/auth',
  sanitize: sanitizeString,
})
  .use(authPlugin)

  .get(
    '/is_token_valid',
    ({ user }) => {
      logger.info('Token is valid', user);
      return successResponse();
    },
    { auth: true }
  )

  .post(
    '/register',
    async ({ body }) => {
      const id = crypto.randomUUID();
      const hashedPassword = await Bun.password.hash(body.password);

      const res = userRepo.create(id, {
        name: body.name,
        email: body.email,
        password: hashedPassword,
      });
      logger.info('[DB] Registered', res);

      return successResponse();
    },
    { body: userCreateDTO }
  )

  .post(
    '/login',
    async ({ body, setAccessToken, setRefreshToken, setCsrfToken }) => {
      const user = userRepo.getByEmail(body.email);
      if (!user) throw new UnauthorizedError('Invalid credentials');

      const isPasswordMatch = await Bun.password.verify(body.password, user.password);
      if (!isPasswordMatch) throw new UnauthorizedError('Invalid credentials');

      const payload = { sub: user.id, tokenVersion: crypto.randomUUID() };

      const res = userRepo.updateRefreshTokerVersion(payload.sub, payload.tokenVersion);
      logger.info('[DB] Login and update refresh token', res);

      await setAccessToken(payload);
      await setRefreshToken(payload);
      await setCsrfToken();

      return successResponse();
    },
    { body: userLoginDTO }
  )

  .post('/refresh', async ({ verifyRefreshToken, setAccessToken, setCsrfToken, clearToken }) => {
    const data = await verifyRefreshToken();
    if (!data) {
      clearToken();
      throw new UnauthorizedError();
    }

    const user = userRepo.getById(data.sub as string);
    if (!user || user?.refreshTokenVersion !== data.tokenVersion) {
      clearToken();
      throw new UnauthorizedError();
    }

    await setAccessToken({ sub: data.sub as string, tokenVersion: data.tokenVersion as string });
    await setCsrfToken();
    logger.info('[DB] Refresh previous access token', data);

    return successResponse();
  })

  .post(
    '/request-reset-password',
    async ({ body }) => {
      // Make sure always return success 200
      try {
        const resetToken = generatePin();
        const resetExpiry = formatTimestamp(Date.now() + 60 * 60 * 1000); // 1 hour
        const res = userRepo.updateResetToken(body.email, resetToken, resetExpiry);
        logger.info('[DB] Request reset password', res);
        logger.info('[DB] Request reset password token', { resetToken, resetExpiry });

        // TODO: implement email notification

        return successResponse('Please check your email');
      } catch (err) {
        return successResponse('Please check your email');
      }
    },
    { body: t.Pick(userLoginDTO, t.Literal('email')) }
  )

  .post(
    '/reset-password',
    async ({ body }) => {
      const now = formatTimestamp(Date.now());
      const user = userRepo.getUserByResetToken(body.email, body.token, now);
      if (!user) throw new UnauthorizedError();

      const hashedPassword = await Bun.password.hash(body.password);
      const res = userRepo.update(user.id, { name: user.name, email: user.email, password: hashedPassword });
      logger.info('[DB] Reset password', res);

      return successResponse();
    },
    { body: userResetPasswordDTO }
  )

  .get('/logout', async ({ verifyRefreshToken, clearToken }) => {
    const data = await verifyRefreshToken();
    if (data) {
      const res = userRepo.updateRefreshTokerVersion(data.sub as string, null);
      logger.info('[DB] Logout user', res);
    }
    clearToken();
    logger.info('[DB] Logout success');

    return successResponse();
  });
