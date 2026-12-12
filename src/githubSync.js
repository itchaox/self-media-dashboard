export const GITHUB_CONFIG = {
  owner: 'itchaox',
  repo: 'self-media-dashboard',
  branch: 'main',
  path: 'src/data/prompts.json',
};

const TOKEN_STORAGE_KEY = 'smd.githubToken.v1';

export function getSavedGithubToken() {
  try {
    return (localStorage.getItem(TOKEN_STORAGE_KEY) || '').trim();
  } catch {
    return '';
  }
}

export function setSavedGithubToken(token) {
  const cleaned = String(token || '').trim();
  try {
    if (cleaned) {
      localStorage.setItem(TOKEN_STORAGE_KEY, cleaned);
    } else {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
    return true;
  } catch {
    return false;
  }
}

function toBase64(text) {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function fromBase64(base64) {
  const binary = atob(String(base64 || '').replace(/\s/g, ''));
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

function buildHeaders(token) {
  const headers = {
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

function getApiUrl() {
  const { owner, repo, path } = GITHUB_CONFIG;
  return `https://api.github.com/repos/${owner}/${repo}/contents/${path}`;
}

function formatGithubError(status, detail) {
  if (status === 401) return 'GitHub Token 无效或已过期，请重新填写。';
  if (status === 403) return 'Token 权限不足，请确认已开启该仓库的 Contents: Read and write 权限。';
  if (status === 404) return '未找到仓库或提示词文件，请检查仓库权限设置。';
  if (status === 409) return '远端文件刚被其他设备修改，请先拉取最新数据后再重试。';
  return detail ? `GitHub 同步失败（${status}）：${detail}` : `GitHub 同步失败（${status}）`;
}

async function parseErrorMessage(res) {
  try {
    const data = await res.json();
    return formatGithubError(res.status, data?.message);
  } catch {
    return formatGithubError(res.status);
  }
}

export async function fetchRemotePrompts(token) {
  const url = `${getApiUrl()}?ref=${encodeURIComponent(GITHUB_CONFIG.branch)}`;
  const res = await fetch(url, {
    method: 'GET',
    headers: buildHeaders(token),
    cache: 'no-store',
  });
  if (res.status === 404) {
    return { items: [], sha: undefined };
  }
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res));
  }
  const data = await res.json();
  const decoded = fromBase64(data.content || '');
  const parsed = JSON.parse(decoded || '[]');
  return {
    items: Array.isArray(parsed) ? parsed : [],
    sha: data.sha,
  };
}

export async function saveRemotePrompts(token, items, commitMessage) {
  if (!token) {
    throw new Error('请先配置 GitHub Token。');
  }
  // Always read the latest SHA right before committing to avoid stale-SHA conflicts.
  const current = await fetchRemotePrompts(token);
  const content = toBase64(`${JSON.stringify(items, null, 2)}\n`);
  const payload = {
    message: commitMessage || 'chore(prompts): 更新提示词数据',
    content,
    branch: GITHUB_CONFIG.branch,
  };
  if (current.sha) {
    payload.sha = current.sha;
  }

  const res = await fetch(getApiUrl(), {
    method: 'PUT',
    headers: {
      ...buildHeaders(token),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res));
  }
  const data = await res.json();
  return {
    sha: data?.content?.sha,
    commitUrl: data?.commit?.html_url,
  };
}
