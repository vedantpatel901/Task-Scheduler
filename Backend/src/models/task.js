'use strict';
const {
  Model
} = require('sequelize');
const { TASK_STATUS} = require('../enums/index.js');
module.exports = (sequelize, DataTypes) => {
  class Task extends Model {
    /**
     * Helper method for defining associations.
     * This method is not a part of Sequelize lifecycle.
     * The `models/index` file will call this method automatically.
     */
    static associate(models) {
      // define association here
    }
  }
  Task.init({
    title:{ type : DataTypes.STRING, allowNull: false },
    description: DataTypes.TEXT,
    scheduledAt: { type: DataTypes.DATE, allowNull: false },
    status: { type: DataTypes.STRING, allowNull: false , defaultValue: TASK_STATUS.PENDING},
    attempts: { type: DataTypes.INTEGER, allowNull: false , defaultValue: 0},
    lastError: DataTypes.TEXT,
    executedAt: DataTypes.DATE,
    completedAt: DataTypes.DATE
  }, {
    sequelize,
    modelName: 'Task',
  });
  return Task;
};