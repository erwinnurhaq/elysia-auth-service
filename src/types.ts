import { t } from 'elysia';

export const userCreateDTO = t.Object({
  name: t.String({ minLength: 1, maxLength: 50 }),
  email: t.String({ format: 'email', error: 'Invalid email' }),
  password: t.String({ minLength: 8, maxLength: 50 }),
});
export type UserCreateDTO = typeof userCreateDTO.static;

export const userLoginDTO = t.Pick(userCreateDTO, t.Union([t.Literal('email'), t.Literal('password')]));
export type UserLoginDTO = typeof userLoginDTO.static;

export const userResetPasswordDTO = t.Intersect([userLoginDTO, t.Object({ token: t.String() })]);
export type UserResetPasswordDTO = typeof userResetPasswordDTO.static;

export type User = {
  id: string;
  name: string;
  email: string;
  password: string;
  createdAt: string;
  updatedAt: string;
  refreshTokenVersion?: string;
  resetToken?: string;
  resetExpiry?: string;
};
