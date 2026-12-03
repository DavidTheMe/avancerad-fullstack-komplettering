const express = require('express');
const cors = require('cors');

const app = express();

// CORS: tillåt frontend-domänen (sätts via CORS_ORIGIN i molnet), annars alla.
app.use(cors({ origin: process.env.CORS_ORIGIN || '*' }));
app.use(express.json());

// Enkel request-loggning: metod, sökväg, statuskod och svarstid.
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    if (process.env.NODE_ENV !== 'test') {
      console.log(
        `[${new Date().toISOString()}] ${req.method} ${req.originalUrl} -> ${res.statusCode} (${Date.now() - start} ms)`
      );
    }
  });
  next();
});

/**
 * @openapi
 * /:
 *   get:
 *     summary: Returnerar ett meddelande om att API:et körs
 *     description: Svaret cachas i 30 sekunder (Cache-Control).
 *     responses:
 *       200:
 *         description: API:et körs
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                   example: API körs
 *                 timestamp:
 *                   type: string
 *                   format: date-time
 */
app.get('/', (req, res) => {
  // Prestanda: låt webbläsare/proxy cacha svaret i 30 sekunder.
  res.set('Cache-Control', 'public, max-age=30');
  res.json({ message: 'API körs', timestamp: new Date().toISOString() });
});

/**
 * @openapi
 * /health:
 *   get:
 *     summary: Hälsokontroll
 *     description: Används av hosting/Docker för att se att tjänsten lever.
 *     responses:
 *       200:
 *         description: Tjänsten är frisk
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 status:
 *                   type: string
 *                   example: ok
 *                 uptime:
 *                   type: number
 *                   example: 12.34
 */
app.get('/health', (req, res) => {
  res.set('Cache-Control', 'no-store');
  res.status(200).json({ status: 'ok', uptime: process.uptime() });
});

// 404 för okända routes
app.use((req, res) => {
  res.status(404).json({ error: 'Not found' });
});

// Central felhantering med loggning
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error(`[ERROR] ${req.method} ${req.originalUrl}:`, err.stack || err);
  res.status(500).json({ error: 'Internal server error' });
});

module.exports = app;
