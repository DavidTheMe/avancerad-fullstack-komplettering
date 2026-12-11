const express = require('express');
const cors = require('cors');

const app = express();

// CORS: tillåt bara frontend-domänen (CORS_ORIGIN sätts i molnet).
// Ingen fallback till '*' (CodeQL: js/cors-permissive-configuration) –
// lokalt utan Docker körs frontend på http://localhost:5173.
app.use(cors({ origin: process.env.CORS_ORIGIN || 'http://localhost:5173' }));
app.use(express.json());

// Enkel request-loggning: metod, sökväg, statuskod och svarstid.
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    if (process.env.NODE_ENV !== 'test') {
      // Användarstyrd data (URL:en) skickas som argument, inte som del av formatsträngen.
      console.log(
        '[%s] %s %s -> %d (%d ms)',
        new Date().toISOString(),
        req.method,
        req.originalUrl,
        res.statusCode,
        Date.now() - start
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
  // Formatsträngen är fast; URL:en skickas som argument (CodeQL: js/tainted-format-string).
  console.error('[ERROR] %s %s:', req.method, req.originalUrl, err.stack || err);
  res.status(500).json({ error: 'Internal server error' });
});

module.exports = app;
