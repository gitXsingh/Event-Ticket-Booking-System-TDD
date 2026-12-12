import { Prisma, PrismaClient, type EventCategory } from '@prisma/client';
import { ConflictError, NotFoundError } from '../../errors/app-error.js';

export type EventRecord = {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: EventCategory;
  eventDateTime: Date;
  ticketPrice: Prisma.Decimal;
  availableSeats: number;
  createdAt: Date;
  updatedAt: Date;
};

export type CreateEventInput = {
  eventCode: string;
  name: string;
  venue: string;
  category: EventCategory;
  eventDateTime: Date;
  ticketPrice: number;
  availableSeats: number;
};

export type ListUpcomingEventsInput = {
  skip: number;
  take: number;
  now: Date;
};

export type SearchEventsInput = ListUpcomingEventsInput & {
  name?: string;
  venue?: string;
  category?: EventCategory;
  startDate?: Date;
  endDate?: Date;
  minPrice?: number;
  maxPrice?: number;
};

export type UpdateEventInput = {
  name?: string;
  venue?: string;
  category?: EventCategory;
  eventDateTime?: Date;
  ticketPrice?: number;
};

export type AddSeatsInput = {
  seats: number;
};

export interface EventRepository {
  create(input: CreateEventInput): Promise<EventRecord>;
  listUpcoming(input: ListUpcomingEventsInput): Promise<{ events: EventRecord[]; total: number }>;
  search(input: SearchEventsInput): Promise<{ events: EventRecord[]; total: number }>;
  findById(id: string): Promise<EventRecord | null>;
  update(id: string, input: UpdateEventInput): Promise<EventRecord>;
  delete(id: string): Promise<void>;
  addSeats(id: string, seats: number): Promise<EventRecord>;
}

export class PrismaEventRepository implements EventRepository {
  constructor(private readonly database: PrismaClient) {}

  async create(input: CreateEventInput) {
    try {
      return await this.database.event.create({ data: input });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictError('Event code already exists.');
      }
      throw error;
    }
  }

  async listUpcoming({ skip, take, now }: ListUpcomingEventsInput) {
    return this.search({ skip, take, now });
  }

  async search(input: SearchEventsInput) {
    const eventDateTime =
      input.startDate || input.endDate
        ? {
            ...(input.startDate ? { gte: input.startDate } : {}),
            ...(input.endDate ? { lte: input.endDate } : {}),
          }
        : { gt: input.now };
    const ticketPrice =
      input.minPrice !== undefined || input.maxPrice !== undefined
        ? {
            ...(input.minPrice !== undefined ? { gte: input.minPrice } : {}),
            ...(input.maxPrice !== undefined ? { lte: input.maxPrice } : {}),
          }
        : undefined;
    const where: Prisma.EventWhereInput = {
      eventDateTime,
      ...(input.name ? { name: { contains: input.name, mode: 'insensitive' } } : {}),
      ...(input.venue ? { venue: { contains: input.venue, mode: 'insensitive' } } : {}),
      ...(input.category ? { category: input.category } : {}),
      ...(ticketPrice ? { ticketPrice } : {}),
    };
    const [total, events] = await this.database.$transaction([
      this.database.event.count({ where }),
      this.database.event.findMany({
        where,
        orderBy: [{ eventDateTime: 'asc' }, { id: 'asc' }],
        skip: input.skip,
        take: input.take,
      }),
    ]);
    return { events, total };
  }

  findById(id: string) {
    return this.database.event.findUnique({ where: { id } });
  }

  async update(id: string, input: UpdateEventInput) {
    try {
      return await this.database.event.update({ where: { id }, data: input });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictError('Event code already exists.');
      }
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
        throw new NotFoundError('Event not found.');
      }
      throw error;
    }
  }

  async delete(id: string) {
    try {
      await this.database.event.delete({ where: { id } });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2003') {
        throw new ConflictError('Event cannot be deleted because booking records exist.');
      }
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
        throw new NotFoundError('Event not found.');
      }
      throw error;
    }
  }

  async addSeats(id: string, seats: number) {
    try {
      return await this.database.event.update({
        where: { id },
        data: { availableSeats: { increment: seats } },
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
        throw new NotFoundError('Event not found.');
      }
      throw error;
    }
  }
}
