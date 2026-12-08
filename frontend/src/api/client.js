let previewRequest;
export function installPreviewTransport(request) {
  previewRequest = request;
}

export async function api(path, options = {}) {
  if (previewRequest) return previewRequest(path, options);
  let response;
  try {
    response = await fetch('/api/v1' + path, {
      credentials: 'same-origin',
      ...options,
      headers: { Accept: 'application/json', ...options.headers },
    });
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    throw new Error('Không thể kết nối đến máy chủ BlueMoon.');
  }
  if (response.status === 204) return null;
  const body = await response.json().catch(() => null);
  if (!response.ok || body === null) {
    const error = new Error(body?.message || 'Máy chủ chưa trả về dữ liệu hợp lệ.');
    error.status = response.status;
    error.code = body?.code;
    error.fieldErrors = body?.fieldErrors;
    throw error;
  }
  return body;
}

export async function sessionAction(path, body, method = 'POST', headers = {}, { signal } = {}) {
  const csrf = await api('/auth/csrf', { signal });
  return api(path, {
    method, signal,
    headers: { ...headers, 'Content-Type': 'application/json', [csrf.headerName]: csrf.token },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}
