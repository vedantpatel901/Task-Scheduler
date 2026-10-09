const { StatusCodes } = require('http-status-codes');
const AppError = require('../utils/AppError');
const { safeParse } = require('zod');


const validate = (schema, source = 'body') => (req, res, next) => {
  const result = schema.safeParse(req[source]);

  if (!result.success) {
    const details = result.error.issues.map((issue) => ({
      field: issue.path.join('.'),
      message: issue.message,
    }));
    throw new AppError('Validation failed', StatusCodes.BAD_REQUEST, details);
  }

  req.validated = { ...req.validated, [source]: result.data };
  next();
};

module.exports = validate;