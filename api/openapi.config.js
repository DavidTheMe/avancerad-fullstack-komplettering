const path = require('path');

module.exports = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'Komplettering API',
      version: '1.0.0',
      description: 'Automatiskt genererad API-dokumentation (swagger-jsdoc).',
    },
  },
  apis: [path.join(__dirname, 'app.js')],
};
