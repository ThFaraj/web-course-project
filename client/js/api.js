// Member 1: the ONE way the frontend talks to the backend.
//   const products = await api.get('/api/products?q=coffee');
//   await api.post('/api/cart/items', { productId: 3, quantity: 1 });
// If the server answers 4xx/5xx, the call throws an Error whose message is the server's "error" text.

async function request(method, url, body) {
  const options = {
    method,
    headers: {},
    credentials: 'same-origin',
  };

  if (body !== undefined && body !== null) {
    if (typeof FormData !== 'undefined' && body instanceof FormData) {
      options.body = body;
    } else {
      options.headers['Content-Type'] = 'application/json';
      options.body = JSON.stringify(body);
    }
  }

  const response = await fetch(url, options);
  if (response.status === 204) return null; // 204 No Content (e.g. after DELETE)

  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const error = new Error((data && data.error) || `Request failed (${response.status})`);
    error.status = response.status; // e.g. 400, 401, 403, 404, 409
    error.code = data && data.code; // e.g. "CART_OTHER_VITRINE"
    throw error;
  }

  return data;
}

const api = {
  get: (url) => request('GET', url),
  post: (url, body = {}) => request('POST', url, body),
  put: (url, body) => request('PUT', url, body),
  patch: (url, body) => request('PATCH', url, body),
  del: (url) => request('DELETE', url),
};
