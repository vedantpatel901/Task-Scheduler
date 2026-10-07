const taskRepository = require('../repositories/taskRepository');
const AppError = require('../utils/AppError');
const { TASK_STATUS } = require('../enums');

class TaskService {
     async createTask(data) {
        const {title,description,scheduledAt} = data;

         if (!title) {
            throw new AppError('Title is required',400);
        }

         if (!scheduledAt) {
            throw new AppError('scheduledAt is required',400);
        }

        const scheduledTime = new Date(scheduledAt);
         if (Number.isNaN(scheduledTime.getTime())) {
            throw new AppError(
                'Invalid scheduledAt date',
                400
            );
        }
        if (scheduledTime <= new Date()) {
            throw new AppError(
                'Scheduled time must be in the future',
                400
            );
        }

        const task = await taskRepository.create({
            title,
            description,
            scheduledAt: scheduledTime,
            status: TASK_STATUS.PENDING,
            attempts: 0
        });

        return task;
    }

     async getAllTasks() {
        const result = await taskRepository.findAndCountAll({
            order: [['createdAt', 'DESC']]
        });

        return result;
    }

     async completeTask(id) {
        const task = await taskRepository.findById(id);

        if (!task) {
            throw new AppError(
                'Task not found',
                404
            );
        }

        if (task.status === TASK_STATUS.COMPLETED) {
            throw new AppError(
                'Task is already completed',
                400
            );
        }

        if (task.status === TASK_STATUS.FAILED) {
            throw new AppError(
                'Failed task cannot be completed',
                400
            );
        }
         const updatedTask = await taskRepository.update(id, {
            status: TASK_STATUS.COMPLETED,
            completedAt: new Date()
        });
        return updatedTask;
    }
}

module.exports = new TaskService();