import request from 'supertest';
import { server } from '../../../src/server/Server';
import { DatabaseConnector } from '../../../src/shared-library/connectors/DatabaseConnector';

jest.mock('../../../src/shared-library/connectors/DatabaseConnector', () => {
  return {
    DatabaseConnector: jest.fn().mockImplementation(() => {
      return {
        connect: jest.fn().mockResolvedValue(true),
        disconnect: jest.fn().mockResolvedValue(true),
      };
    }),
  };
});

describe('GET /health', () => {
  let dbConnectorInstance: DatabaseConnector;

  beforeAll(() => {
    dbConnectorInstance = new DatabaseConnector();
  });

  afterAll(async () => {
    server.close();
    await dbConnectorInstance.disconnect('Server');
  });

  it('returns 200 with JSON status, ISO8601 timestamp and uptime without credentials', async () => {
    const response = await request(server.app).get('/health');

    expect(response.status).toBe(200);
    expect(response.headers['content-type']).toMatch(/application\/json/);
    expect(Object.keys(response.body).sort()).toEqual(['status', 'timestamp', 'uptime']);
    expect(response.body.status).toBe('ok');
    expect(new Date(response.body.timestamp).toISOString()).toBe(response.body.timestamp);
  });

  it('returns uptime as non-negative whole seconds that matches the process uptime', async () => {
    const uptimeSpy = jest.spyOn(process, 'uptime').mockReturnValue(123.89);

    const response = await request(server.app).get('/health');

    uptimeSpy.mockRestore();
    expect(response.body.uptime).toBe(123);
    expect(Number.isInteger(response.body.uptime)).toBe(true);
  });

  it('returns a current timestamp on each call', async () => {
    const before = Date.now();
    const first = await request(server.app).get('/health');
    await new Promise((resolve) => setTimeout(resolve, 5));
    const second = await request(server.app).get('/health');
    const after = Date.now();

    const firstTime = new Date(first.body.timestamp).getTime();
    const secondTime = new Date(second.body.timestamp).getTime();
    expect(firstTime).toBeGreaterThanOrEqual(before);
    expect(secondTime).toBeLessThanOrEqual(after);
    expect(secondTime).toBeGreaterThan(firstTime);
  });

  it('keeps the protected /api/health route rejects requests without a key', async () => {
    const response = await request(server.app).get('/api/health');

    expect(response.status).toBe(401);
  });
});
