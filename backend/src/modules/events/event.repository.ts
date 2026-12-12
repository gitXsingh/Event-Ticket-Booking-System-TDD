import { Prisma, PrismaClient, type EventCategory } from '@prisma/client';
import { ConflictError } from '../../errors/app-error.js';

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

export interface EventRepository {
  create(input: CreateEventInput): Promise<EventRecord>;
  listUpcoming(input: ListUpcomingEventsInput): Promise<{ events: EventRecord[]; total: number }>;
  findById(id: string): Promise<EventRecord | null>;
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
    const where = { eventDateTime: { gt: now } };
    const [total, events] = await this.database.$transaction([
      this.database.event.count({ where }),
      this.database.event.findMany({
        where,
        orderBy: [{ eventDateTime: 'asc' }, { id: 'asc' }],
        skip,
        take,
      }),
    ]);
    return { events, total };
  }

  findById(id: string) {
    return this.database.event.findUnique({ where: { id } });
  }
}
