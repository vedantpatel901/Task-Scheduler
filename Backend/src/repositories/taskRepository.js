const {Op} = require('sequelize');
const {Task} = require('../models');
const { TASK_STATUS } = require('../enums');
const CrudRepository = require('./crudRepository');

class TaskRepository extends CrudRepository {
  constructor() {
    super(Task);
  }
 async claimForProcessing(id) {
    const [count] = await this.model.update(
      { status: TASK_STATUS.PROCESSING },
      { where: { id, status: TASK_STATUS.PENDING } }
    );
    return count === 1;
  }
}

module.exports = new TaskRepository();
