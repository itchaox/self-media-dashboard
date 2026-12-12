import React, { useState, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { ConfigProvider, App, Alert, Button, Input, Select, Modal, Form, Tag, Card, Empty, Tabs, Radio, Space, theme } from 'antd';
import zhCN from 'antd/locale/zh_CN';
import ToolPage from './ToolPage';
import repoPrompts from './data/prompts.json';
import {
  GITHUB_CONFIG,
  getSavedGithubToken,
  setSavedGithubToken,
  fetchRemotePrompts,
  saveRemotePrompts,
} from './githubSync';
import {
  CompressOutlined,
  MailOutlined,
  SnippetsOutlined,
  CodeOutlined,
  VideoCameraOutlined,
  PictureOutlined,
  CloudOutlined,
  CheckCircleOutlined,
  SyncOutlined,
} from '@ant-design/icons';

import './style.css';
const LEGACY_PROMPTS_KEY = 'smd.prompts.v1';
const OVERRIDE_PROMPTS_KEY = 'smd.prompts.override.v1';
const read = (key, fallback) => {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
};
const tools = [
  ['blank-line-remover', '空行去除器', '清理 Markdown 多余空行，自动规范化格式，支持快捷键与一键复制。', CompressOutlined],
  ['email-template-builder', '商单自荐邮件模板', '自定义商务合作邮件模板，快速生成符合个人风格的报价/沟通邮件。', MailOutlined],
  ['prompt-manager', '提示词管理', '保存常用提示词，按分类与标签整理，随时编辑和查找。', SnippetsOutlined],
];
const promptCategories = [
  { value: 'frontend', label: '前端网页', Icon: CodeOutlined },
  { value: 'video', label: '视频生成', Icon: VideoCameraOutlined },
  { value: 'image', label: '图片生成', Icon: PictureOutlined },
];
const categoryMap = Object.fromEntries(promptCategories.map((c) => [c.value, c]));
const getCategory = (item) => (categoryMap[item?.category] ? item.category : promptCategories[0].value);
const normalizePrompt = (p) => ({
  id: p?.id || crypto.randomUUID(),
  title: String(p?.title || '').trim(),
  category: getCategory(p),
  content: String(p?.content || '').trim(),
  tags: [...new Set(Array.isArray(p?.tags) ? p.tags : [])],
});
const initialRepoPrompts = Array.isArray(repoPrompts) ? repoPrompts.map(normalizePrompt) : [];

function Prompts() {
  const { message, modal } = App.useApp();
  const [githubToken, setGithubToken] = useState(getSavedGithubToken);
  const [syncModalOpen, setSyncModalOpen] = useState(false);
  const [tokenInput, setTokenInput] = useState('');
  const [syncing, setSyncing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [hasLocalOverride, setHasLocalOverride] = useState(
    () => !import.meta.env.DEV && Array.isArray(read(OVERRIDE_PROMPTS_KEY, null))
  );
  const [items, setItems] = useState(() => {
    if (!import.meta.env.DEV) {
      const override = read(OVERRIDE_PROMPTS_KEY, null);
      if (Array.isArray(override)) return override.map(normalizePrompt);
    }
    return initialRepoPrompts;
  });
  const [category, setCategory] = useState(promptCategories[0].value);
  const [query, setQuery] = useState('');
  const [tag, setTag] = useState();
  const [editing, setEditing] = useState(null);
  const [open, setOpen] = useState(false);
  const [form] = Form.useForm();

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (import.meta.env.DEV) {
        try {
          const res = await fetch('/__api/prompts');
          if (!res.ok) return;
          const fileData = await res.json();
          const normalizedFile = Array.isArray(fileData) ? fileData.map(normalizePrompt) : [];
          if (normalizedFile.length > 0) {
            if (!cancelled) setItems(normalizedFile);
            return;
          }
          const legacy = read(LEGACY_PROMPTS_KEY, []);
          if (Array.isArray(legacy) && legacy.length > 0) {
            const migrated = legacy.map(normalizePrompt);
            const saveRes = await fetch('/__api/prompts', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(migrated),
            });
            if (saveRes.ok && !cancelled) {
              setItems(migrated);
              message.success(`已自动将本地浏览器中的 ${migrated.length} 条提示词同步到 src/data/prompts.json`);
            }
          }
        } catch {
          // Fallback to imported JSON if dev API is unavailable
        }
        return;
      }

      if (!githubToken || Array.isArray(read(OVERRIDE_PROMPTS_KEY, null))) return;
      try {
        const remote = await fetchRemotePrompts(githubToken);
        if (!cancelled) {
          setItems(remote.items.map(normalizePrompt));
        }
      } catch {
        // Keep bundled repoPrompts if remote fetch fails (e.g. offline)
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [githubToken, message]);

  const allTags = [...new Set(items.flatMap((p) => p.tags || []))];
  const categoryItems = items.filter((p) => getCategory(p) === category);
  const categoryTags = [...new Set(categoryItems.flatMap((p) => p.tags || []))];

  const writeLocalDevFile = async (next) => {
    const res = await fetch('/__api/prompts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(next),
    });
    if (!res.ok) throw new Error('写入 src/data/prompts.json 失败');
    try {
      localStorage.setItem(LEGACY_PROMPTS_KEY, JSON.stringify(next));
    } catch {
      // Ignore localStorage quota error
    }
  };

  const persist = async (next, commitMessage) => {
    setSaving(true);
    try {
      if (import.meta.env.DEV) {
        await writeLocalDevFile(next);
        setItems(next);
        message.success('已保存到 src/data/prompts.json');
        return true;
      }
      if (githubToken) {
        await saveRemotePrompts(githubToken, next, commitMessage);
        localStorage.removeItem(OVERRIDE_PROMPTS_KEY);
        setHasLocalOverride(false);
        setItems(next);
        message.success('已同步提交到 GitHub 仓库');
        return true;
      }
      localStorage.setItem(OVERRIDE_PROMPTS_KEY, JSON.stringify(next));
      setHasLocalOverride(true);
      setItems(next);
      message.info('已暂存到当前浏览器；配置 GitHub Token 后可直接同步回仓库');
      return true;
    } catch (err) {
      message.error(err?.message || '保存失败，请稍后重试。');
      return false;
    } finally {
      setSaving(false);
    }
  };

  const openSyncSettings = () => {
    setTokenInput(githubToken);
    setSyncModalOpen(true);
  };

  const saveSyncSettings = async () => {
    const cleaned = tokenInput.trim();
    if (!cleaned) {
      message.warning('请输入 GitHub Token');
      return;
    }
    setSyncing(true);
    try {
      const remote = await fetchRemotePrompts(cleaned);
      setSavedGithubToken(cleaned);
      setGithubToken(cleaned);
      if (!import.meta.env.DEV && !hasLocalOverride) {
        setItems(remote.items.map(normalizePrompt));
      }
      setSyncModalOpen(false);
      message.success('GitHub 同步连接成功');
    } catch (err) {
      message.error(err?.message || '连接失败，请检查 Token 权限');
    } finally {
      setSyncing(false);
    }
  };

  const clearSyncToken = () => {
    setSavedGithubToken('');
    setGithubToken('');
    setTokenInput('');
    setSyncModalOpen(false);
    message.success('已清除本地保存的 GitHub Token');
  };

  const pullFromGithub = async () => {
    if (!githubToken) {
      openSyncSettings();
      return;
    }
    setSyncing(true);
    try {
      const remote = await fetchRemotePrompts(githubToken);
      const next = remote.items.map(normalizePrompt);
      if (import.meta.env.DEV) {
        await writeLocalDevFile(next);
      } else {
        localStorage.removeItem(OVERRIDE_PROMPTS_KEY);
        setHasLocalOverride(false);
      }
      setItems(next);
      message.success(
        import.meta.env.DEV
          ? `已从 GitHub 拉取 ${next.length} 条提示词并写入 src/data/prompts.json`
          : `已从 GitHub 拉取最新数据（共 ${next.length} 条）`
      );
    } catch (err) {
      message.error(err?.message || '拉取失败，请检查网络或 Token');
    } finally {
      setSyncing(false);
    }
  };

  const pushOverrideToGithub = async () => {
    if (!githubToken) {
      openSyncSettings();
      return;
    }
    await persist(items, 'chore(prompts): 同步本地暂存提示词到仓库');
  };

  const exportJson = () => {
    const blob = new Blob([`${JSON.stringify(items, null, 2)}\n`], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'prompts.json';
    a.click();
    URL.revokeObjectURL(url);
    message.success('已导出 prompts.json');
  };

  const resetToRepo = () => {
    localStorage.removeItem(OVERRIDE_PROMPTS_KEY);
    setHasLocalOverride(false);
    setItems(initialRepoPrompts);
    message.success('已恢复为仓库最新数据');
  };

  function edit(item) {
    setEditing(item);
    form.setFieldsValue(
      item
        ? {
            title: item.title || '',
            category: getCategory(item),
            content: item.content || '',
            tags: item.tags || [],
          }
        : {
            title: '',
            category,
            content: '',
            tags: [],
          }
    );
    setOpen(true);
  }

  const countByCategory = (value) => items.filter((p) => getCategory(p) === value).length;

  const filtered = categoryItems.filter((p) => {
    if (tag && !(p.tags || []).includes(tag)) return false;
    return [p.title, p.content, ...(p.tags || [])]
      .join(' ')
      .toLowerCase()
      .includes(query.toLowerCase());
  });

  const tabItems = promptCategories.map(({ value, label, Icon }) => ({
    key: value,
    label: (
      <span className="category-tab-label">
        <Icon />
        <span>{label}</span>
        <span className="category-tab-count">{countByCategory(value)}</span>
      </span>
    ),
  }));

  return (
    <>
      <div className="page-title">
        <div>
          <h1>提示词管理</h1>
          <p>按分类和标签整理常用提示词，随时查找和一键复制。</p>
        </div>
        <Space wrap>
          {githubToken && (
            <Button
              size="large"
              icon={<SyncOutlined spin={syncing} />}
              onClick={pullFromGithub}
              title="从 GitHub 仓库拉取最新提示词"
            >
              拉取最新
            </Button>
          )}
          <Button
            size="large"
            icon={githubToken ? <CheckCircleOutlined style={{ color: '#059669' }} /> : <CloudOutlined />}
            onClick={openSyncSettings}
          >
            {githubToken ? 'GitHub 已连接' : 'GitHub 同步'}
          </Button>
          <Button type="primary" size="large" onClick={() => edit(null)}>
            ＋ 新增提示词
          </Button>
        </Space>
      </div>
      {hasLocalOverride && (
        <Alert
          style={{ marginBottom: 16 }}
          type="info"
          showIcon
          message={
            githubToken
              ? '检测到当前浏览器有未同步的暂存修改，可一键推送到 GitHub 仓库或恢复仓库数据。'
              : '当前修改仅暂存在本浏览器；配置 GitHub Token 后即可直接写回仓库实现双向同步。'
          }
          action={
            <Space wrap>
              {githubToken ? (
                <Button size="small" type="primary" loading={saving} onClick={pushOverrideToGithub}>
                  推送到 GitHub
                </Button>
              ) : (
                <Button size="small" type="primary" onClick={openSyncSettings}>
                  配置 GitHub 同步
                </Button>
              )}
              <Button size="small" onClick={exportJson}>
                导出 JSON
              </Button>
              <Button size="small" onClick={resetToRepo}>
                恢复仓库数据
              </Button>
            </Space>
          }
        />
      )}
      <Tabs
        className="category-tabs"
        activeKey={category}
        onChange={(next) => {
          setCategory(next);
          setTag(undefined);
        }}
        items={tabItems}
      />
      <div className="filters">
        <Input.Search
          placeholder="搜索标题、内容或标签"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <Select
          aria-label="按标签筛选"
          placeholder="全部标签"
          allowClear
          value={tag}
          onChange={setTag}
          options={categoryTags.map((value) => ({ value, label: value }))}
        />
      </div>
      <div className="prompt-grid">
        {filtered.map((p) => (
          <Card
            key={p.id}
            title={p.title}
            actions={[
              <Button
                type="text"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(p.content);
                    message.success('已复制');
                  } catch {
                    message.error('复制失败，请手动复制。');
                  }
                }}
              >
                复制
              </Button>,
              <Button type="text" onClick={() => edit(p)}>
                编辑
              </Button>,
              <Button
                type="text"
                danger
                onClick={() =>
                  modal.confirm({
                    title: `确定删除“${p.title}”吗？`,
                    okText: '删除',
                    cancelText: '取消',
                    onOk: async () => {
                      const ok = await persist(
                        items.filter((i) => i.id !== p.id),
                        `chore(prompts): 删除提示词「${p.title}」`
                      );
                      if (!ok) return Promise.reject();
                    },
                  })
                }
              >
                删除
              </Button>,
            ]}
          >
            {(p.tags || []).length > 0 && (
              <div className="prompt-tags">
                {p.tags.map((t) => (
                  <Tag key={t} color="green">
                    {t}
                  </Tag>
                ))}
              </div>
            )}
            <p className="prompt-content">{p.content}</p>
          </Card>
        ))}
      </div>
      {!filtered.length && (
        <Empty
          description={
            categoryItems.length
              ? '当前筛选条件下暂无提示词。'
              : `「${categoryMap[category].label}」暂无提示词，点击“新增提示词”开始保存。`
          }
        />
      )}
      <Modal
        title={editing ? '编辑提示词' : '新增提示词'}
        open={open}
        onCancel={() => !saving && setOpen(false)}
        onOk={() => form.submit()}
        confirmLoading={saving}
        okText="保存"
        cancelText="取消"
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={async (values) => {
            const item = normalizePrompt({
              ...values,
              id: editing?.id || crypto.randomUUID(),
            });
            const next = editing
              ? items.map((p) => (p.id === editing.id ? item : p))
              : [item, ...items];
            const commitMsg = editing
              ? `chore(prompts): 更新提示词「${item.title}」`
              : `feat(prompts): 新增提示词「${item.title}」`;
            const ok = await persist(next, commitMsg);
            if (ok) {
              setOpen(false);
            }
          }}
        >
          <Form.Item
            label="分类"
            name="category"
            rules={[{ required: true, message: '请选择分类' }]}
          >
            <Radio.Group className="category-radio-group" optionType="button" buttonStyle="solid">
              {promptCategories.map((c) => (
                <Radio.Button key={c.value} value={c.value}>
                  {c.label}
                </Radio.Button>
              ))}
            </Radio.Group>
          </Form.Item>
          <Form.Item
            label="标题"
            name="title"
            rules={[{ required: true, whitespace: true, message: '请输入提示词标题' }]}
          >
            <Input maxLength={100} placeholder="请输入提示词标题" />
          </Form.Item>
          <Form.Item
            label="提示词内容"
            name="content"
            rules={[{ required: true, whitespace: true, message: '请输入提示词内容' }]}
          >
            <Input.TextArea rows={9} placeholder="请输入提示词内容" />
          </Form.Item>
          <Form.Item label="标签（用逗号分隔）" name="tags">
            <Select
              mode="tags"
              tokenSeparators={[',', '，']}
              options={allTags.map((value) => ({ value, label: value }))}
              placeholder="例如：落地页, 赛博朋克"
            />
          </Form.Item>
        </Form>
      </Modal>
      <Modal
        title="GitHub 双向同步设置"
        open={syncModalOpen}
        onCancel={() => !syncing && setSyncModalOpen(false)}
        footer={
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              {githubToken && (
                <Button danger onClick={clearSyncToken} disabled={syncing}>
                  清除 Token
                </Button>
              )}
            </div>
            <Space>
              <Button onClick={() => setSyncModalOpen(false)} disabled={syncing}>
                取消
              </Button>
              <Button type="primary" loading={syncing} onClick={saveSyncSettings}>
                保存并测试连接
              </Button>
            </Space>
          </div>
        }
      >
        <div className="sync-guide">
          <p>
            同步目标：<code>{GITHUB_CONFIG.owner}/{GITHUB_CONFIG.repo}</code>（<code>{GITHUB_CONFIG.branch}</code> 分支的 <code>{GITHUB_CONFIG.path}</code>）
          </p>
          <ol>
            <li>
              打开{' '}
              <a
                href="https://github.com/settings/personal-access-tokens/new"
                target="_blank"
                rel="noreferrer"
              >
                GitHub Fine-grained Token 创建页
              </a>
            </li>
            <li>
              <strong>Repository access</strong> 选择 <strong>Only select repositories</strong> →{' '}
              <code>{GITHUB_CONFIG.repo}</code>
            </li>
            <li>
              <strong>Repository permissions</strong> 找到 <strong>Contents</strong>，改为{' '}
              <strong>Read and write</strong> 后生成并粘贴到下方
            </li>
          </ol>
          <Input.Password
            value={tokenInput}
            onChange={(e) => setTokenInput(e.target.value)}
            placeholder="粘贴 github_pat_... Token"
            autoComplete="off"
          />
          <p className="sync-note">
            Token 仅保存在当前浏览器的 localStorage 中，不会提交到代码仓库。
          </p>
        </div>
      </Modal>
    </>
  );
}
const base=import.meta.env.BASE_URL;
function Root(){const [dark,setDark]=useState(()=>{try{return (localStorage.getItem('smd.theme')|| (matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'))==='dark'}catch{return false}});const name=location.pathname.match(/\/tools\/([^/.]+)/)?.[1];useEffect(()=>{document.documentElement.classList.toggle('dark',dark);localStorage.setItem('smd.theme',dark?'dark':'light')},[dark]);return <ConfigProvider locale={zhCN} theme={{algorithm:dark?theme.darkAlgorithm:theme.defaultAlgorithm,token:{colorPrimary:'#059669',borderRadius:12,fontFamily:'-apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif'}}}><App><header className="app-header"><a href={base}>{name?'← 返回工具台':'阿超自媒体工具台'}</a><Button aria-label="切换主题" onClick={()=>setDark(!dark)}>{dark?'☀':'☾'}</Button></header><main className="app-main">{!name?<div className="tool-grid">{tools.map(([id,title,description,Icon])=><a key={id} href={`${base}tools/${id}.html`}><Card hoverable><div className="tool-heading"><div className={`tool-icon tool-icon-${id}`}><Icon aria-hidden="true" /></div><h3>{title}</h3></div><p>{description}</p></Card></a>)}</div>:name==='prompt-manager'?<Prompts/>:<ToolPage name={name} toggleTheme={()=>setDark(!dark)}/>}</main></App></ConfigProvider>}
createRoot(document.getElementById('root')).render(<Root/>);
