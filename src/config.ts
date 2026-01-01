export const APP_CONFIG = {
  PORT: process.env.PORT || '',
  ENV: process.env.NODE_ENV || '',
  SQLITE_DB_PATH: process.env.SQLITE_DB_PATH || '',
  CORS_ORIGIN: process.env.CORS_ORIGIN || '',
  JWT_ACCESS_SECRET: process.env.JWT_ACCESS_SECRET || '',
  JWT_REFRESH_SECRET: process.env.JWT_REFRESH_SECRET || '',
};

if (Object.keys(APP_CONFIG).some((val) => !val)) {
  console.error('Missing Config');
  process.exit();
}

export const ACCESS_TOKEN_OPTIONS = {
  httpOnly: true,
  secure: true, // Only sends over HTTPS
  sameSite: 'lax', // Needed for cross-site navigation, 'strict' is safer but can be restrictive
  maxAge: 15 * 60,
} as {};

export const REFRESH_TOKEN_OPTIONS = {
  httpOnly: true,
  secure: true,
  sameSite: 'lax',
  maxAge: 7 * 24 * 60 * 60,
} as {};

export const CSRF_TOKEN_OPTIONS = {
  httpOnly: false,
  path: '/',
  sameSite: 'lax',
} as {};
