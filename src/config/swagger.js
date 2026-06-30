const fs = require('fs');
const path = require('path');
const swaggerJSDoc = require('swagger-jsdoc');
const swaggerUi = require('swagger-ui-express');
const config = require('./config');

const swaggerDefinition = {
  openapi: '3.0.0',
  info: {
    title: 'Express JS + Prisma + Postgres Starter API',
    version: '1.0.0',
    description: 'Production-ready Express.js API server utilizing Prisma ORM and PostgreSQL.',
  },
  servers: [
    {
      url: `http://localhost:${config.port}/api/v1`,
      description: 'Local Development Server',
    },
  ],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
    },
  },
};

/**
 * Programmatically discover modules and setup Swagger spec dropdowns
 * @param {object} app - Express application instance
 */
const setupSwagger = (app) => {
  const modulesDir = path.join(__dirname, '../modules');
  const specs = [];

  // 1. Add the Global Combined Specification (All Modules)
  const combinedSpec = swaggerJSDoc({
    swaggerDefinition,
    apis: [path.join(modulesDir, '*/*.routes.js').replace(/\\/g, '/')],
  });
  
  specs.push({
    url: '/swagger/all.json',
    name: 'All Module APIs',
    spec: combinedSpec,
  });

  // 2. Dynamically scan modules directory for subgroups
  try {
    const modules = fs.readdirSync(modulesDir).filter((file) => {
      return fs.statSync(path.join(modulesDir, file)).isDirectory();
    });

    modules.forEach((mod) => {
      const modPath = path.join(modulesDir, mod);
      
      // Check if folder contains any route files before generating a spec
      const hasRoutes = fs.readdirSync(modPath).some((file) => file.endsWith('.routes.js'));
      if (!hasRoutes) return;

      const modTitle = mod.charAt(0).toUpperCase() + mod.slice(1);
      const subgroupSpec = swaggerJSDoc({
        swaggerDefinition: {
          ...swaggerDefinition,
          info: {
            ...swaggerDefinition.info,
            title: `${modTitle} Module APIs`,
          },
        },
        apis: [path.join(modPath, '*.routes.js').replace(/\\/g, '/')],
      });

      specs.push({
        url: `/swagger/${mod}.json`,
        name: `${modTitle} Module`,
        spec: subgroupSpec,
      });
    });
  } catch (err) {
    console.error('Failed to dynamically generate Swagger specs:', err);
  }

  // 3. Expose JSON Specs endpoints
  specs.forEach((item) => {
    app.get(item.url, (req, res) => res.json(item.spec));
  });

  // 4. Mount Swagger UI with the programmatically generated urls dropdown
  app.use(
    '/api-docs',
    swaggerUi.serve,
    swaggerUi.setup(null, {
      swaggerOptions: {
        urls: specs.map((item) => ({ url: item.url, name: item.name })),
        persistAuthorization: true,
        filter: true,
      },
    })
  );
};

module.exports = setupSwagger;
