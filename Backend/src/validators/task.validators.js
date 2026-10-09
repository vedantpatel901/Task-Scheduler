const {z} = require('zod');
const { TASK_STATUS } = require('../enums/index.js');

const createTaskSchema = z.object({
    title : z.string().min(1 , {message: 'title is required'}).trim().max(255),
    description : z.string().trim().optional(),
    scheduledAt : z.coerce.date().refine((date) => date > new Date() ),
})

const listTaskSchema = z.object({
    status : z.enum(Object.values(TASK_STATUS)).optional(),
})

const taskIdSchema = z.object({
  id: z.coerce.number().int().positive(),
});

module.exports = { createTaskSchema, listTaskSchema, taskIdSchema };