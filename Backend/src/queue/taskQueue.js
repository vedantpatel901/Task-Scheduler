const { Queue } = require('bullmq');
const connection = require('./connection');

const QUEUE_NAME = 'tasks';

const taskQueue = new Queue(QUEUE_NAME, { connection });

const scheduleTask = (task) => {
  const delay = Math.max(0, new Date(task.scheduledAt).getTime() - Date.now());

   return taskQueue.add(
    'execute-task',
    { taskId: task.id },
    {
      jobId: `task-${task.id}`,
      delay,
      attempts: 3,
      backoff: { type: 'exponential', delay: 5000 },
      removeOnComplete: true,
      removeOnFail: false,
    }
  );
};

module.exports = { taskQueue, scheduleTask, QUEUE_NAME };