import { Elysia } from 'elysia';
import { authApi } from './authApi';
import { usersApi } from './usersApi';

export const api = new Elysia({
  name: 'main-api',
  prefix: '/api',
})
  .use(authApi)
  .use(usersApi);
