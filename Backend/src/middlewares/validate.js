const { StatusCodes } = require('http-status-codes');
const AppError = require('../utils/AppError');
const { createTaskSchema } = require('../validators/task.validator');

const validateTask = (req, res, next) => {
    const result = createTaskSchema.safeParse(req.body);

  if (!result.success) {
    const details = result.
    error.issues.map((issue) => ({
      field: issue.path.join('.'),
      message: issue.message,
    }));
    throw new AppError('Validation failed', StatusCodes.BAD_REQUEST, details);
  }

  req.body = result.data;
  next();
};

module.exports = { validateTask };