const {Op} = require('sequelize');
const {Task} = require('../models');
const { TASK_STATUS } = require('../enums');
const {CrudRepository} = require('./crudRepository');

class TaskRepository extends CrudRepository {
  constructor() {
    super(Task);
  }}

module.exports = new TaskRepository();
