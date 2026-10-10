const taskExample = {
  id: 7,
  title: 'Call dentist',
  description: 'About the appointment',
  scheduledAt: '2026-10-09T13:02:00.000Z',
  status: 'PENDING',
  attempts: 0,
  lastError: null,
  executedAt: null,
  completedAt: null,
  createdAt: '2026-10-09T13:00:00.000Z',
  updatedAt: '2026-10-09T13:00:00.000Z',
};

const errorResponse = (description) => ({
  description,
  content: {
    'application/json': {
      schema: { $ref: '#/components/schemas/Error' },
    },
  },
});

module.exports = {
  openapi: '3.0.3',
  info: {
    title: 'Task Scheduler API',
    version: '1.0.0',
    description:
      'Create scheduled tasks. A background worker (BullMQ + Redis) executes them at the scheduled time.',
  },
  servers: [{ url: 'http://localhost:3000/api' }],
  tags: [{ name: 'Tasks' }, { name: 'Health' }],
  paths: {
    '/health': {
      get: {
        tags: ['Health'],
        summary: 'Check that the server is running',
        responses: { 200: { description: 'Server is up' } },
      },
    },
    '/tasks': {
      post: {
        tags: ['Tasks'],
        summary: 'Create a scheduled task',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/CreateTask' },
            },
          },
        },
        responses: {
          201: {
            description: 'Task created with status PENDING',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean', example: true },
                    data: { $ref: '#/components/schemas/Task' },
                  },
                },
              },
            },
          },
          400: errorResponse('Validation failed'),
        },
      },
      get: {
        tags: ['Tasks'],
        summary: 'List tasks',
        parameters: [
          {
            name: 'status',
            in: 'query',
            required: false,
            schema: {
              type: 'string',
              enum: ['PENDING', 'PROCESSING', 'EXECUTED', 'COMPLETED', 'FAILED'],
            },
          },
        ],
        responses: {
          200: {
            description: 'List of tasks',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean', example: true },
                    data: { type: 'array', items: { $ref: '#/components/schemas/Task' } },
                    total: { type: 'integer', example: 1 },
                  },
                },
              },
            },
          },
          400: errorResponse('Invalid status filter'),
        },
      },
    },
    '/tasks/{id}/complete': {
      patch: {
        tags: ['Tasks'],
        summary: 'Mark a task as completed',
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'integer', example: 7 } },
        ],
        responses: {
          200: {
            description: 'Task marked COMPLETED',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean', example: true },
                    data: { $ref: '#/components/schemas/Task' },
                  },
                },
              },
            },
          },
          400: errorResponse('Invalid id'),
          404: errorResponse('Task not found'),
          409: errorResponse('Task cannot be completed in its current status'),
        },
      },
    },
  },
  components: {
    schemas: {
      CreateTask: {
        type: 'object',
        required: ['title', 'scheduledAt'],
        properties: {
          title: { type: 'string', example: 'Call dentist' },
          description: { type: 'string', example: 'About the appointment' },
          scheduledAt: {
            type: 'string',
            format: 'date-time',
            description: 'Must be in the future',
            example: '2026-10-09T18:32:00+05:30',
          },
        },
      },
      Task: {
        type: 'object',
        example: taskExample,
        properties: {
          id: { type: 'integer' },
          title: { type: 'string' },
          description: { type: 'string', nullable: true },
          scheduledAt: { type: 'string', format: 'date-time' },
          status: {
            type: 'string',
            enum: ['PENDING', 'PROCESSING', 'EXECUTED', 'COMPLETED', 'FAILED'],
          },
          attempts: { type: 'integer' },
          lastError: { type: 'string', nullable: true },
          executedAt: { type: 'string', format: 'date-time', nullable: true },
          completedAt: { type: 'string', format: 'date-time', nullable: true },
          createdAt: { type: 'string', format: 'date-time' },
          updatedAt: { type: 'string', format: 'date-time' },
        },
      },
      Error: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: false },
          message: { type: 'string', example: 'Validation failed' },
          details: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                field: { type: 'string', example: 'title' },
                message: { type: 'string' },
              },
            },
          },
        },
      },
    },
  },
};