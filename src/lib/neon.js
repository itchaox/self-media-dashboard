import { createClient } from '@neondatabase/neon-js';
import { BetterAuthReactAdapter } from '@neondatabase/neon-js/auth/react/adapters';

const authUrl = (import.meta.env.VITE_NEON_AUTH_URL || '').trim();
const dataApiUrl = (import.meta.env.VITE_NEON_DATA_API_URL || '').trim();

export const isNeonConfigured = Boolean(authUrl && dataApiUrl);

export const neonClient = isNeonConfigured
  ? createClient({
      auth: {
        adapter: BetterAuthReactAdapter(),
        url: authUrl,
      },
      dataApi: {
        url: dataApiUrl,
      },
    })
  : null;

function assertClient() {
  if (!neonClient) {
    throw new Error('Neon 尚未配置，请检查 VITE_NEON_AUTH_URL 和 VITE_NEON_DATA_API_URL。');
  }
  return neonClient;
}

const PROMPT_COLUMNS = 'id, title, category, content, tags, pinned_at, created_at, updated_at';

export async function listPrompts() {
  const client = assertClient();
  const { data, error } = await client
    .from('prompts')
    .select(PROMPT_COLUMNS)
    .order('pinned_at', { ascending: false, nullsFirst: false })
    .order('created_at', { ascending: false });
  if (error) throw new Error(error.message || '加载提示词失败');
  return data || [];
}

export async function createPrompt(payload) {
  const client = assertClient();
  const { data, error } = await client
    .from('prompts')
    .insert({
      title: payload.title,
      category: payload.category,
      content: payload.content,
      tags: payload.tags || [],
    })
    .select(PROMPT_COLUMNS)
    .single();
  if (error) throw new Error(error.message || '新增提示词失败');
  return data;
}

export async function updatePrompt(id, payload) {
  const client = assertClient();
  const { data, error } = await client
    .from('prompts')
    .update({
      title: payload.title,
      category: payload.category,
      content: payload.content,
      tags: payload.tags || [],
      updated_at: new Date().toISOString(),
    })
    .eq('id', id)
    .select(PROMPT_COLUMNS)
    .single();
  if (error) throw new Error(error.message || '更新提示词失败');
  return data;
}

export async function togglePromptPin(id, pinned) {
  const client = assertClient();
  const { data, error } = await client
    .from('prompts')
    .update({
      pinned_at: pinned ? new Date().toISOString() : null,
      updated_at: new Date().toISOString(),
    })
    .eq('id', id)
    .select(PROMPT_COLUMNS)
    .single();
  if (error) throw new Error(error.message || '置顶操作失败');
  return data;
}

export async function deletePrompt(id) {
  const client = assertClient();
  const { error } = await client.from('prompts').delete().eq('id', id);
  if (error) throw new Error(error.message || '删除提示词失败');
}

const NOTE_COLUMNS = 'id, slug, title, content, updated_at';

export async function getWorkspaceNote(slug) {
  const client = assertClient();
  const { data, error } = await client
    .from('workspace_notes')
    .select(NOTE_COLUMNS)
    .eq('slug', slug)
    .maybeSingle();
  if (error) throw new Error(error.message || '加载模板失败');
  return data || null;
}

export async function saveWorkspaceNote(slug, payload) {
  const client = assertClient();
  const existing = await getWorkspaceNote(slug);
  const now = new Date().toISOString();
  if (existing?.id) {
    const { data, error } = await client
      .from('workspace_notes')
      .update({
        title: payload.title,
        content: payload.content,
        updated_at: now,
      })
      .eq('id', existing.id)
      .select(NOTE_COLUMNS)
      .single();
    if (error) throw new Error(error.message || '保存模板失败');
    return data;
  }
  const { data, error } = await client
    .from('workspace_notes')
    .insert({
      slug,
      title: payload.title,
      content: payload.content,
      updated_at: now,
    })
    .select(NOTE_COLUMNS)
    .single();
  if (error) throw new Error(error.message || '保存模板失败');
  return data;
}
