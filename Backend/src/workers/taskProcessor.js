const taskRepository = require('../repositories/taskRepository.js');
const { TASK_STATUS } = require('../enums');

const processTask = async (job) => {
  const { taskId } = job.data;

  const claimed = await taskRepository.claimForProcessing(taskId);
  if (!claimed) return;

  const task = await taskRepository.findById(taskId);

  try {
    if (task.title.toLowerCase().includes('fail')) {
      throw new Error('Simulated failure');
    }
    console.log(`Reminder fired: ${task.title}`);

    await taskRepository.update(taskId, {
      status: TASK_STATUS.EXECUTED,
      executedAt: new Date(),
      attempts: task.attempts + 1,
      lastError: null,
    });
  } catch (err) {
    const isFinalAttempt = job.attemptsMade + 1 >= job.opts.attempts;

    await taskRepository.update(taskId, {
      status: isFinalAttempt ? TASK_STATUS.FAILED : TASK_STATUS.PENDING,
      attempts: task.attempts + 1,
      lastError: err.message,
    });

    throw err;
  }
};

module.exports = processTask;