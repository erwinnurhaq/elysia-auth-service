import { Elysia } from 'elysia';
import { APP_CONFIG } from './config';
import { globalCors, globalErrorHandler, globalRequestLogger } from './middleware';
import { api } from './api';

const app = new Elysia()
  .use(globalCors)
  .use(globalErrorHandler)
  .use(globalRequestLogger)
  .get('/', () => 'Hello :)')
  .use(api)
  .listen(APP_CONFIG.PORT);

console.log(`Server is running at ${app.server?.hostname}:${app.server?.port} [${APP_CONFIG.ENV}]`);
