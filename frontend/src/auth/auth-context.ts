import { createContext } from 'react';
import type { User } from './auth-api';

export type RegistrationInput = { name: string; email: string; password: string };
export type AuthContextValue = {
  user: User | null;
  loading: boolean;
  error: string | null;
  login: (email: string, password: string) => Promise<User>;
  register: (input: RegistrationInput) => Promise<User>;
  logout: () => Promise<void>;
};
export const AuthContext = createContext<AuthContextValue | null>(null);
