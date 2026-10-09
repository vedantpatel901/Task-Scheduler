const { Worker } = require('bullmq');
const connection = require('../queue/connection');
const {QUEUE_NAME } = require('../queue/taskQueue');
const processTask = require('./taskProcessor');
const worker = new Worker(QUEUE_NAME, processTask, { connection, concurrency: 5 });

worker.on('ready', () => console.log('Worker is running'));
worker.on('completed', (job) => console.log(`Job ${job.id} completed`));
worker.on('failed', (job, err) => console.log(`Job ${job.id} failed: ${err.message}`));