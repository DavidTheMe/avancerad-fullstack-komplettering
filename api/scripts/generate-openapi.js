// Genererar OpenAPI-spec från JSDoc-kommentarerna i app.js
// och en enkel Swagger UI-sida. Körs i pipelinen och publiceras till GitHub Pages.
const fs = require('fs');
const path = require('path');
const swaggerJsdoc = require('swagger-jsdoc');
const options = require('../openapi.config');

const spec = swaggerJsdoc(options);
const outDir = path.join(__dirname, '..', 'docs');
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, 'openapi.json'), JSON.stringify(spec, null, 2));

const html = `<!DOCTYPE html>
<html lang="sv">
<head>
  <meta charset="UTF-8" />
  <title>Komplettering API – dokumentation</title>
  <link rel="stylesheet" href="https://unpkg.com/swagger-ui-dist@5/swagger-ui.css" />
</head>
<body>
  <div id="swagger-ui"></div>
  <script src="https://unpkg.com/swagger-ui-dist@5/swagger-ui-bundle.js"></script>
  <script>window.ui = SwaggerUIBundle({ url: 'openapi.json', dom_id: '#swagger-ui' });</script>
</body>
</html>
`;
fs.writeFileSync(path.join(outDir, 'index.html'), html);

console.log(
  `OpenAPI-spec skriven till ${path.join(outDir, 'openapi.json')} (${Object.keys(spec.paths || {}).length} paths)`
);
