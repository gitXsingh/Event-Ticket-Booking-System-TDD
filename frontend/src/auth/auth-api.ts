import { apiRequest } from '../api/client';

export type User = { id: string; email: string; role: 'USER' | 'ADMIN' };
type Credentials = { email: string; password: string };
type Registration = { name: string; email: string; password: string };

export function getCurrentUser() {
  return apiRequest<{ user: User }>('/auth/me');
}
export function loginUser(input: Credentials) {
  return apiRequest<{ user: User }>('/auth/login', { method: 'POST', body: input });
}
export function registerUser(input: Registration) {
  return apiRequest<{ user: User }>('/auth/register', { method: 'POST', body: input });
}
export function logoutUser() {
  return apiRequest<{ message: string }>('/auth/logout', { method: 'POST', body: {} });
}
