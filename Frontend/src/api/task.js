const BASE_URL = import.meta.env.VITE_API_URL || 'https://task-scheduler-gl0w.onrender.com/api';

async function request(path, options) {
  const response = await fetch(BASE_URL + path, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  const body = await response.json();

  if (!response.ok) {
    throw new Error(body.message || 'Something went wrong');
  }
  return body;
}

export function getTasks(status) {
  const query = status ? `?status=${status}` : '';
  return request('/tasks' + query);
}

export function addTask(task) {
  return request('/tasks', { method: 'POST', body: JSON.stringify(task) });
}

export function finishTask(id) {
  return request(`/tasks/${id}/complete`, { method: 'PATCH' });
}