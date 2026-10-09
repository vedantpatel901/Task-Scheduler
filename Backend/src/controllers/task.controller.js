const {StatusCodes} = require('http-status-codes');
const taskService = require('../services/taskService.JS');

const createTask = async (req, res, next) => {
   const task = await taskService.createTask(req.validated.body);
   res.status(StatusCodes.CREATED).json({ success : true , data :task });
}

const getAllTasks = async (req, res, next) => {
  const {rows , count} = await taskService.getAllTasks(req.validated.query);
  res.status(StatusCodes.OK).json({ success : true , data : rows , total :count});
}

const completeTask = async (req, res) => {
  const task = await taskService.completeTask(req.validated.params.id);
  res.status(StatusCodes.OK).json({ success: true, data: task });
};

module.exports = { createTask, getAllTasks, completeTask };