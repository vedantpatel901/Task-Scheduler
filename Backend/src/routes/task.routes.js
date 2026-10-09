const { Router } = require('express');
const validate = require('../middlewares/validate');
const { createTaskSchema, listTaskSchema, taskIdSchema } = require('../validators/task.validators');const taskController = require('../controllers/task.controller');

const router = Router();

router.post('/',validate(createTaskSchema ,'body'), taskController.createTask);
router.get('/', validate(listTaskSchema, 'query'), taskController.getAllTasks);
router.patch('/:id/complete', validate(taskIdSchema, 'params'), taskController.completeTask);

module.exports = router;

