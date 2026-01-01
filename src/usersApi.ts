import { Elysia } from 'elysia';
import { protectedRoutePlugin } from './middleware';
import { logger } from './logger';
import { successResponse } from './utils';
import { userRepo } from './database';

export const usersApi = new Elysia({
  name: 'users-api',
  prefix: '/users',
})
  .use(protectedRoutePlugin)
  .get('/me', async ({ user }) => {
    logger.info('User me get for: ', user);
    const data = userRepo.getById(user.sub as string);
    return successResponse(data);
  });
