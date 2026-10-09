const { StatusCodes } = require('http-status-codes');
const taskRepository = require('../repositories/taskRepository');
const AppError = require('../utils/AppError');
const { TASK_STATUS } = require('../enums');
const { scheduleTask } = require('../queue/taskQueue');

class TaskService {
  async createTask({ title, description, scheduledAt }) {
    const task = await taskRepository.create({
      title,
      description,
      scheduledAt,
      status: TASK_STATUS.PENDING,
      attempts: 0,
    });
   await scheduleTask(task);
    return task;
  }

  async getAllTasks({ status } = {}) {
    return taskRepository.findAndCountAll({
      where: status ? { status } : {},  
      order: [['createdAt', 'DESC']],
    });
  }

  async completeTask(id) {
    const task = await taskRepository.findById(id);
    if (!task) throw new AppError('Task not found', StatusCodes.NOT_FOUND);

    const blocked = [TASK_STATUS.COMPLETED, TASK_STATUS.PROCESSING, TASK_STATUS.FAILED];
    if (blocked.includes(task.status)) {
      throw new AppError(
        `Task cannot be completed. Current status: ${task.status}`,
        StatusCodes.CONFLICT
      );
    }

    return taskRepository.update(id, {
      status: TASK_STATUS.COMPLETED,
      completedAt: new Date(),
    });
  }
}

module.exports = new TaskService();