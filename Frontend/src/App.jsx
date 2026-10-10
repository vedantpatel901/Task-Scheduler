import { useEffect, useState } from 'react';
import { getTasks, addTask, finishTask } from './api/task';
import './App.css';

const STATUSES = ['', 'PENDING', 'PROCESSING', 'EXECUTED', 'COMPLETED', 'FAILED'];
const PRESETS = [
  { label: 'In 1 min', minutes: 1 },
  { label: 'In 10 min', minutes: 10 },
  { label: 'In 1 hour', minutes: 60 },
];

function formatDate(value) {
  return new Date(value).toLocaleString();
}

export default function App() {
  const [tasks, setTasks] = useState([]);
  const [filter, setFilter] = useState('');
  const [error, setError] = useState('');

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [scheduledAt, setScheduledAt] = useState('');

  async function loadTasks() {
    try {
      const result = await getTasks(filter);
      setTasks(result.data);
      setError('');
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    loadTasks();
    const timer = setInterval(loadTasks, 5000);
    return () => clearInterval(timer);
  }, [filter]);

  function fillTime(minutes) {
    const offset = new Date().getTimezoneOffset() * 60000;
    const localTime = new Date(Date.now() + minutes * 60000 - offset);
    setScheduledAt(localTime.toISOString().slice(0, 16));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    try {
      await addTask({
        title,
        description: description || undefined,
        scheduledAt: new Date(scheduledAt).toISOString(),
      });
      setTitle('');
      setDescription('');
      setScheduledAt('');
      loadTasks();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleComplete(id) {
    try {
      await finishTask(id);
      loadTasks();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <main className="container">
      <h1>Task Scheduler</h1>

      <form className="card" onSubmit={handleSubmit}>
        <input
          placeholder="Title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          required
        />
        <textarea
          placeholder="Description (optional)"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
        <input
          type="datetime-local"
          value={scheduledAt}
          onChange={(e) => setScheduledAt(e.target.value)}
          required
        />
        <div className="row">
          {PRESETS.map((preset) => (
            <button
              type="button"
              className="ghost"
              key={preset.label}
              onClick={() => fillTime(preset.minutes)}
            >
              {preset.label}
            </button>
          ))}
        </div>
        <button type="submit">Add task</button>
      </form>

      <div className="row filters">
        {STATUSES.map((status) => (
          <button
            key={status}
            className={filter === status ? 'active' : 'ghost'}
            onClick={() => setFilter(status)}
          >
            {status || 'ALL'}
          </button>
        ))}
      </div>

      {error && <p className="error">{error}</p>}
      {tasks.length === 0 && <p className="muted">No tasks yet.</p>}

      <ul className="list">
        {tasks.map((task) => (
          <li key={task.id} className="card">
            <div className="task-head">
              <strong>{task.title}</strong>
              <span className={'badge badge-' + task.status.toLowerCase()}>
                {task.status}
              </span>
            </div>
            {task.description && <p className="muted">{task.description}</p>}
            <p className="muted">Scheduled: {formatDate(task.scheduledAt)}</p>
            {task.executedAt && <p className="muted">Executed: {formatDate(task.executedAt)}</p>}
            {task.status === 'FAILED' && <p className="error">{task.lastError}</p>}
            {(task.status === 'PENDING' || task.status === 'EXECUTED') && (
              <button onClick={() => handleComplete(task.id)}>Mark completed</button>
            )}
          </li>
        ))}
      </ul>

      <p className="muted small">Refreshes every 5 seconds</p>
    </main>
  );
}