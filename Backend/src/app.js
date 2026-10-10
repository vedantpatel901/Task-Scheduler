const swaggerUi = require('swagger-ui-express');
const swaggerDocument = require('./docs/swagger');
const express = require('express');
const cors = require('cors');
const routes = require('./routes');
const notFound = require('../src/middlewares/notFound');
const errorHandler = require('../src/middlewares/error-handler');


const app = express();
app.use(express.json());
app.use(cors());
app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(swaggerDocument));
app.use('/api', routes);
app.use(notFound);
app.use(errorHandler);

module.exports = app;