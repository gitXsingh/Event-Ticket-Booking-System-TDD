import { Prisma, PrismaClient, type Role } from '@prisma/client';
import { ConflictError } from '../../errors/app-error.js';

export type UserRecord = {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  role: Role;
  createdAt: Date;
};

export type CreateUserInput = {
  name: string;
  email: string;
  passwordHash: string;
  role: Role;
};

export interface UserRepository {
  findByEmail(email: string): Promise<UserRecord | null>;
  create(input: CreateUserInput): Promise<UserRecord>;
}

export class PrismaUserRepository implements UserRepository {
  constructor(private readonly database: PrismaClient) {}

  findByEmail(email: string) {
    return this.database.user.findUnique({ where: { email } });
  }

  async create(input: CreateUserInput) {
    try {
      return await this.database.user.create({
        data: input,
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictError('Email already registered.');
      }
      throw error;
    }
  }
}
