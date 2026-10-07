const { StatusCodes } = require('http-status-codes');

const errorHandler = (err, req, res, next) => {
  const statusCode = err.statusCode || StatusCodes.INTERNAL_SERVER_ERROR;

  if (statusCode === StatusCodes.INTERNAL_SERVER_ERROR) {
    console.error(err);
  }

  res.status(statusCode).json({
    success: false,
    message:
      statusCode === StatusCodes.INTERNAL_SERVER_ERROR
        ? 'Internal server error'
        : err.message,
    details: err.details,
  });
};

module.exports = errorHandler;