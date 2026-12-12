export type AuthenticatedUser = {
  id: string;
  email: string;
  role: 'USER' | 'ADMIN';
};
