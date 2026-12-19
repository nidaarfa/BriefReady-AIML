const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');

async function parseApiResponse(response) {
  let payload;
  try {
    payload = await response.json();
  } catch {
    throw new Error(
      'The server returned an unexpected response. Please try again in a moment.'
    );
  }

  if (!response.ok || !payload?.success) {
    const err = new Error(
      payload?.error || 'Something went wrong while processing your request. Please try again.'
    );
    err.status = response.status;
    throw err;
  }

  return payload.data;
}

async function apiRequest(method, path, body = undefined) {
  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method,
      headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error(
      'We could not connect to the BriefReady server. Please check your internet connection or try again in a moment.'
    );
  }

  return parseApiResponse(response);
}

/* ==================== Core Analysis & Discovery ==================== */
export function analyseProject(projectRequest, source = 'manual') {
  return apiRequest('POST', '/api/analyse', { projectRequest, source });
}

export function classifyRequirement(text) {
  return apiRequest('POST', '/api/ml/classify', { text });
}

export function fetchDiscoverySuggestions(discoveryState) {
  return apiRequest('POST', '/api/discovery/suggestions', discoveryState);
}

export function generateDiscoveryDescription(discoveryState) {
  return apiRequest('POST', '/api/discovery/generate', discoveryState);
}

/* ==================== Round 3: Shareable Review Links & Sign-Off ==================== */
export function createShareLink({ brief, previousBrief = null, signOff, expiresInDays = 14 }) {
  return apiRequest('POST', '/api/briefs/share', {
    brief,
    previousBrief,
    signOff,
    expiresInDays,
  });
}

export function fetchSharedBrief(token) {
  return apiRequest('GET', `/api/briefs/${encodeURIComponent(token)}`);
}

export function saveSharedBrief(token, { brief, previousBrief, signOff }) {
  return apiRequest('PATCH', `/api/briefs/${encodeURIComponent(token)}`, {
    brief,
    previousBrief,
    signOff,
  });
}

export function submitSignOff(token, { role, signed, name, note = '' }) {
  return apiRequest('POST', `/api/briefs/${encodeURIComponent(token)}/signoff`, {
    role,
    signed,
    name,
    note,
  });
}

export function revokeShareLink(token) {
  return apiRequest('DELETE', `/api/briefs/${encodeURIComponent(token)}`);
}

/* ==================== Round 3: Multi-Source Ingestion (Doc / URL) ==================== */
export async function uploadRequirementDocument(file) {
  const formData = new FormData();
  formData.append('file', file);

  let response;
  try {
    response = await fetch(`${API_BASE}/api/ingest/document`, {
      method: 'POST',
      body: formData,
    });
  } catch {
    throw new Error(
      'We could not upload that document right now. Please check your connection and try again.'
    );
  }

  return parseApiResponse(response);
}

export function fetchReferenceUrl(url) {
  return apiRequest('POST', '/api/ingest/url', { url });
}
