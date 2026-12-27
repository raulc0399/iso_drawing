async function request(path, method = 'GET', body = undefined) {
  const response = await fetch(path, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined,
  }).catch(() => {
    throw new Error('The server does not answer. Start it again with "npm start".');
  });
  const result = await response.json();

  if (!response.ok) {
    throw new Error(result.error);
  }

  return result;
}

const scenePath = (name) => `/api/scenes/${encodeURIComponent(name)}`;

export const api = {
  listScenes: () => request('/api/scenes'),
  readScene: (name) => request(scenePath(name)),
  createScene: (name, scene) => request(scenePath(name), 'POST', scene),
  updateScene: (name, scene) => request(scenePath(name), 'PUT', scene),
  claudeStatus: () => request('/api/claude'),
  startClaude: () => request('/api/claude/start', 'POST'),
  sendPrompt: (prompt) => request('/api/claude/prompts', 'POST', prompt),
};

export function onSceneFileChange(listener) {
  new EventSource('/api/events').addEventListener('message', (event) => listener(JSON.parse(event.data).name));
}
