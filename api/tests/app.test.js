const request = require('supertest');
const app = require('../app');

describe('API', () => {
  test('GET / svarar med meddelande och cache-header', async () => {
    const res = await request(app).get('/');
    expect(res.status).toBe(200);
    expect(res.body.message).toBe('API körs');
    expect(res.headers['cache-control']).toContain('max-age=30');
  });

  test('GET /health returnerar 200 och status ok', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
  });

  test('okänd route ger 404', async () => {
    const res = await request(app).get('/finns-inte');
    expect(res.status).toBe(404);
  });
});
