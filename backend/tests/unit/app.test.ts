import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { createApp } from '../../src/app.js';

describe('health endpoint', () => {
  it('reports an available database', async () => {
    const database = { $queryRaw: vi.fn().mockResolvedValue([{ '?column?': 1 }]) };

    const response = await request(createApp({ database })).get('/api/health');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: 'ok', database: 'up' });
    expect(database.$queryRaw).toHaveBeenCalledOnce();
  });
});
