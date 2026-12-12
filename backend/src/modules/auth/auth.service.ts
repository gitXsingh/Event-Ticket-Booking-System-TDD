import { ConflictError, UnauthorizedError } from '../../errors/app-error.js';
import type { LoginInput, RegistrationInput } from './auth.validation.js';
import type { UserRepository, UserRecord } from './user.repository.js';
import type { AuthenticatedUser } from './types.js';

type PasswordHasher = (password: string) => Promise<string>;

export type SafeUser = Omit<UserRecord, 'passwordHash'>;

export function serializeAuthenticatedUser(user: AuthenticatedUser): AuthenticatedUser {
  return { id: user.id, email: user.email, role: user.role };
}

type RegistrationDetails = Omit<RegistrationInput, 'role'> &
  Partial<Pick<RegistrationInput, 'role'>>;

export async function registerUser(
  input: RegistrationDetails,
  repository: UserRepository,
  passwordHasher: PasswordHasher,
): Promise<SafeUser> {
  const existingUser = await repository.findByEmail(input.email);
  if (existingUser) {
    throw new ConflictError('Email already registered.');
  }

  const passwordHash = await passwordHasher(input.password);
  const user = await repository.create({
    name: input.name,
    email: input.email,
    passwordHash,
    role: 'USER',
  });

  return toSafeUser(user);
}

export function toSafeUser(user: UserRecord): SafeUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt,
  };
}

type PasswordVerifier = (password: string, passwordHash: string) => Promise<boolean>;

export async function loginUser(
  input: LoginInput,
  repository: UserRepository,
  passwordVerifier: PasswordVerifier,
): Promise<SafeUser> {
  const user = await repository.findByEmail(input.email);
  if (!user) {
    throw new UnauthorizedError();
  }

  let passwordMatches = false;
  try {
    passwordMatches = await passwordVerifier(input.password, user.passwordHash);
  } catch {
    throw new UnauthorizedError();
  }

  if (!passwordMatches) {
    throw new UnauthorizedError();
  }

  return toSafeUser(user);
}
