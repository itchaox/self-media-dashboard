import React, { useState, useEffect, useCallback, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import {
  ConfigProvider,
  App,
  Alert,
  Button,
  Input,
  Select,
  Modal,
  Form,
  Card,
  Empty,
  Tabs,
  Radio,
  Popover,
  Drawer,
  Spin,
  Segmented,
  theme,
} from 'antd';
import zhCN from 'antd/locale/zh_CN';
import ToolPage from './ToolPage';
import {
  isNeonConfigured,
  neonClient,
  listPrompts,
  createPrompt,
  updatePrompt,
  togglePromptPin,
  deletePrompt,
  getWorkspaceNote,
  saveWorkspaceNote,
} from './lib/neon';
import {
  CompressOutlined,
  MailOutlined,
  SnippetsOutlined,
  CodeOutlined,
  VideoCameraOutlined,
  PictureOutlined,
  LogoutOutlined,
  CopyOutlined,
  CheckOutlined,
  PushpinOutlined,
  PushpinFilled,
  BulbOutlined,
  FileTextOutlined,
  RightOutlined,
  EditOutlined,
  DeleteOutlined,
} from '@ant-design/icons';

import './style.css';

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
  id: p?.id,
  title: String(p?.title || '').trim(),
  category: getCategory(p),
  content: String(p?.content || '').trim(),
  tags: [...new Set(Array.isArray(p?.tags) ? p.tags : [])],
  pinned_at: p?.pinned_at || null,
  created_at: p?.created_at || null,
});
const sortPrompts = (list) =>
  [...list].sort((a, b) => {
    const aPin = a.pinned_at ? Date.parse(a.pinned_at) : 0;
    const bPin = b.pinned_at ? Date.parse(b.pinned_at) : 0;
    if (aPin !== bPin) return bPin - aPin;
    const aTime = a.created_at ? Date.parse(a.created_at) : 0;
    const bTime = b.created_at ? Date.parse(b.created_at) : 0;
    return bTime - aTime;
  });

function AuthCard({ onSuccess }) {
  const { message } = App.useApp();
  const [mode, setMode] = useState('signin');
  const [submitting, setSubmitting] = useState(false);
  const [form] = Form.useForm();

  const onFinish = async (values) => {
    const email = values.email.trim();
    const password = values.password;
    setSubmitting(true);
    try {
      const result =
        mode === 'signin'
          ? await neonClient.auth.signIn.email({ email, password })
          : await neonClient.auth.signUp.email({
              email,
              password,
              name: email.split('@')[0] || 'User',
            });
      if (result?.error) {
        message.error(result.error.message || (mode === 'signin' ? '登录失败，请检查账号密码' : '注册失败'));
        return;
      }
      message.success(mode === 'signin' ? '登录成功' : '注册并登录成功');
      await onSuccess();
    } catch (err) {
      message.error(err?.message || '操作失败，请稍后重试');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-shell">
      <Card className="auth-card">
        <div className="auth-header">
          <h1>提示词管理</h1>
          <p>登录你的 Neon 账号，本地与线上实时同步提示词。</p>
        </div>
        <Segmented
          block
          value={mode}
          onChange={setMode}
          options={[
            { label: '登录', value: 'signin' },
            { label: '首次注册', value: 'signup' },
          ]}
          style={{ marginBottom: 20 }}
        />
        <Form form={form} layout="vertical" onFinish={onFinish}>
          <Form.Item
            label="邮箱"
            name="email"
            rules={[
              { required: true, message: '请输入邮箱' },
              { type: 'email', message: '请输入有效的邮箱格式' },
            ]}
          >
            <Input size="large" placeholder="请输入邮箱" autoComplete="email" />
          </Form.Item>
          <Form.Item
            label="密码"
            name="password"
            rules={[
              { required: true, message: '请输入密码' },
              { min: 8, message: '密码至少需要 8 位字符' },
            ]}
          >
            <Input.Password
              size="large"
              placeholder={mode === 'signup' ? '设置至少 8 位密码' : '请输入密码'}
              autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
            />
          </Form.Item>
          <Button type="primary" htmlType="submit" size="large" block loading={submitting}>
            {mode === 'signin' ? '登录' : '注册并登录'}
          </Button>
        </Form>
      </Card>
    </div>
  );
}

const REVIEW_VERSIONS = [
  {
    key: 'simple',
    slug: 'model-review-flow',
    label: '简洁版流程',
    defaultNote: {
      title: '模型测评简洁流程',
      content: `## 一、开场兴奋
- 先甩 3 秒最炸裂的实测成品画面，顺势夸一波“终于来了”“确实强”，一句话交代这期测什么。

## 二、榜单与官方信息
- 直接截官方图，快速过一遍核心榜单排名、比上代提升了多少，再挑 1-2 个官方主打卖点带过。

## 三、实测演示（核心）
- 用固定提示词跑前端 / 3D / 游戏 / 网页等视觉任务，边放结果边自然点评。

## 四、主观评价
- 报一下这次大概消耗了多少 token（或成本），说下真实感受、值不值得用，顺便提 1-2 个明显的优点或短板。

## 五、结尾
- 一句话总结 + 感谢观看 + 求点赞关注（顺口带一句“评论区聊聊”）。`,
    },
  },
  {
    key: 'detailed',
    slug: 'model-review-flow-detailed',
    label: '详细版（含口播模板）',
    defaultNote: {
      title: '模型测评详细流程与口播模板',
      content: `## 一、开场兴奋（0:00 - 0:20）
- 画面：先甩 3 秒最炸裂的实测成品动效 / 3D 场景，紧接着切口播或模型发布页。
- 口播模板：“【模型名】终于发布了！我第一时间拿我自己的前端硬核题库测了一遍，先看这个一次直出的效果——确实有点东西。今天不讲虚的，直接实测它到底强在哪。”

## 二、榜单与官方信息（0:20 - 0:50）
- 画面：官方基准测试图 + 价格/上下文对比卡片（快速圈重点）。
- 口播模板：“官方这次主打的是【卖点 1】和【卖点 2】，看榜单在【榜单名】上已经追平/超过【竞品】。不过榜单归榜单，我们直接进实测，看它写前端到底稳不稳。”

## 三、实测演示（核心环节）
- 固定变量：同一套提示词、零手动改代码、One-shot 直出，依次展示 3~4 个由浅入深的案例：
  1. 经典基准题（如 2D SVG / 轻量交互：看审美观和代码整洁度）
  2. 3D 场景 / Three.js（看空间结构、物理细节、光影与镜头感）
  3. 复杂单页应用（如音乐合成器 / 模拟器：看多系统联动与 Web Audio）
- 口播点评句式：“注意看这个细节——【具体亮点】明显比上一代稳多了；不过这里还是有点小翻车，【具体瑕疵】。”

## 四、主观评价与成本复盘
- 画面：展示本次实测的 Token 消耗 / 费用截图 + 优缺点清单。
- 口播模板：“这一整轮测下来大概花了【X】万 token，折合【X】块钱。客观说，它最大的优点是【优点】，短板在【短板】。如果你平时主要用来【适用场景】，非常值得切过去试试。”

## 五、结尾互动
- 口播模板：“以上就是【模型名】的真实前端实测。你觉得这波进步大吗？下一期想看我拿它测什么好玩的提示词，欢迎打在评论区。觉得有帮助记得点赞关注，我们下期见！”`,
    },
  },
];
const REVIEW_VERSION_MAP = Object.fromEntries(REVIEW_VERSIONS.map((v) => [v.key, v]));

function renderReviewBlocks(text) {
  const sections = [];
  let current = { heading: '', lines: [] };
  for (const rawLine of String(text || '').split('\n')) {
    const line = rawLine.trimEnd();
    if (line.startsWith('## ')) {
      if (current.heading || current.lines.length) sections.push(current);
      current = { heading: line.slice(3).trim(), lines: [] };
    } else if (line.trim()) {
      current.lines.push(line);
    }
  }
  if (current.heading || current.lines.length) sections.push(current);
  return sections;
}

function ReviewFlowDrawer({ open, onClose }) {
  const { message } = App.useApp();
  const [activeKey, setActiveKey] = useState('simple');
  const [notes, setNotes] = useState(() => ({
    simple: REVIEW_VERSION_MAP.simple.defaultNote,
    detailed: REVIEW_VERSION_MAP.detailed.defaultNote,
  }));
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);
  const [draftTitle, setDraftTitle] = useState('');
  const [draftContent, setDraftContent] = useState('');
  const copyTimerRef = useRef(null);

  useEffect(() => () => clearTimeout(copyTimerRef.current), []);

  useEffect(() => {
    if (!open || loaded) return;
    let cancelled = false;
    setLoading(true);
    (async () => {
      try {
        const [simpleRemote, detailedRemote] = await Promise.all([
          getWorkspaceNote(REVIEW_VERSION_MAP.simple.slug),
          getWorkspaceNote(REVIEW_VERSION_MAP.detailed.slug),
        ]);
        if (!cancelled) {
          setNotes({
            simple: simpleRemote
              ? { title: simpleRemote.title, content: simpleRemote.content }
              : REVIEW_VERSION_MAP.simple.defaultNote,
            detailed: detailedRemote
              ? { title: detailedRemote.title, content: detailedRemote.content }
              : REVIEW_VERSION_MAP.detailed.defaultNote,
          });
        }
      } catch (err) {
        if (!cancelled) {
          message.error(err?.message || '加载测评流程失败，已显示默认模板');
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
          setLoaded(true);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [open, loaded, message]);

  const currentVersion = REVIEW_VERSION_MAP[activeKey];
  const note = notes[activeKey];

  const handleSwitchVersion = (nextKey) => {
    if (saving || nextKey === activeKey) return;
    setEditing(false);
    setCopied(false);
    setActiveKey(nextKey);
  };

  const startEdit = () => {
    setDraftTitle(note.title);
    setDraftContent(note.content);
    setEditing(true);
  };

  const handleSave = async () => {
    const title = draftTitle.trim() || currentVersion.defaultNote.title;
    const content = draftContent.trim();
    if (!content) {
      message.warning('请输入测评流程或口播文案内容');
      return;
    }
    setSaving(true);
    try {
      const saved = await saveWorkspaceNote(currentVersion.slug, { title, content });
      setNotes((prev) => ({
        ...prev,
        [activeKey]: { title: saved.title, content: saved.content },
      }));
      setEditing(false);
      message.success(`「${currentVersion.label}」已保存到云端`);
    } catch (err) {
      message.error(err?.message || '保存失败，请稍后重试');
    } finally {
      setSaving(false);
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(`${note.title}\n\n${note.content}`);
      setCopied(true);
      clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopied(false), 1500);
      message.success('已复制当前版本全文');
    } catch {
      message.error('复制失败，请手动复制');
    }
  };

  const sections = renderReviewBlocks(note.content);

  return (
    <Drawer
      title={editing ? `编辑：${currentVersion.label}` : note.title}
      placement="right"
      open={open}
      onClose={() => {
        if (saving) return;
        setEditing(false);
        onClose();
      }}
      maskClosable={!saving}
      size="large"
      extra={
        editing ? (
          <div className="drawer-actions">
            <Button onClick={() => setEditing(false)} disabled={saving}>
              取消
            </Button>
            <Button type="primary" loading={saving} onClick={handleSave}>
              保存
            </Button>
          </div>
        ) : (
          <div className="drawer-actions">
            <Button icon={copied ? <CheckOutlined /> : <CopyOutlined />} onClick={handleCopy}>
              {copied ? '已复制' : '复制全文'}
            </Button>
            <Button type="primary" icon={<EditOutlined />} onClick={startEdit}>
              编辑
            </Button>
          </div>
        )
      }
    >
      <div className="review-version-bar">
        <Segmented
          block
          size="large"
          value={activeKey}
          disabled={saving}
          onChange={handleSwitchVersion}
          options={REVIEW_VERSIONS.map((v) => ({ label: v.label, value: v.key }))}
        />
      </div>
      {loading ? (
        <div className="loading-shell">
          <Spin />
        </div>
      ) : editing ? (
        <div className="review-editor">
          <div>
            <label className="review-field-label">模板标题</label>
            <Input
              value={draftTitle}
              onChange={(e) => setDraftTitle(e.target.value)}
              maxLength={80}
              placeholder={currentVersion.defaultNote.title}
            />
          </div>
          <div>
            <label className="review-field-label">流程与文案内容（用 ## 开头可自动分段成卡片）</label>
            <Input.TextArea
              value={draftContent}
              onChange={(e) => setDraftContent(e.target.value)}
              rows={20}
              placeholder="按步骤写下你的测评流程、录屏重点或口播框架..."
            />
          </div>
        </div>
      ) : (
        <div className="review-sections">
          {sections.map((sec, idx) => (
            <section key={`${activeKey}-${sec.heading}-${idx}`} className="review-section-card">
              {sec.heading && <h4 className="review-section-title">{sec.heading}</h4>}
              <div className="review-section-body">
                {sec.lines.map((line, lineIdx) => {
                  const trimmed = line.trim();
                  const isSubItem = /^\s{2,}/.test(line);
                  const isBullet = /^[-*•]\s+/.test(trimmed);
                  return (
                    <p
                      key={lineIdx}
                      className={`review-line${isSubItem ? ' is-sub' : ''}${isBullet ? ' is-bullet' : ''}`}
                    >
                      {isBullet ? trimmed.replace(/^[-*•]\s+/, '') : trimmed}
                    </p>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}
    </Drawer>
  );
}

function PromptsWorkspace({ user, onSignOut, onAccountChange }) {
  const { message, modal } = App.useApp();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [copiedId, setCopiedId] = useState(null);
  const [reviewDrawerOpen, setReviewDrawerOpen] = useState(false);
  const [category, setCategory] = useState(promptCategories[0].value);
  const [query, setQuery] = useState('');
  const [tag, setTag] = useState();
  const [editing, setEditing] = useState(null);
  const [open, setOpen] = useState(false);
  const [form] = Form.useForm();
  const copyTimerRef = useRef(null);

  useEffect(() => {
    onAccountChange({ email: user?.email || '', onSignOut });
    return () => onAccountChange(null);
  }, [user?.email, onSignOut, onAccountChange]);

  useEffect(() => () => clearTimeout(copyTimerRef.current), []);

  const reloadPrompts = useCallback(async () => {
    setLoading(true);
    try {
      const rows = await listPrompts();
      setItems(sortPrompts(rows.map(normalizePrompt)));
    } catch (err) {
      message.error(err?.message || '加载提示词失败');
    } finally {
      setLoading(false);
    }
  }, [message]);

  const handleTogglePin = async (prompt) => {
    const nextPinned = !prompt.pinned_at;
    const optimisticPinAt = nextPinned ? new Date().toISOString() : null;
    const previous = items;
    setItems((prev) =>
      sortPrompts(prev.map((p) => (p.id === prompt.id ? { ...p, pinned_at: optimisticPinAt } : p)))
    );
    try {
      const updated = normalizePrompt(await togglePromptPin(prompt.id, nextPinned));
      setItems((prev) => sortPrompts(prev.map((p) => (p.id === prompt.id ? updated : p))));
      message.success(nextPinned ? '已置顶' : '已取消置顶');
    } catch (err) {
      setItems(previous);
      message.error(err?.message || '置顶操作失败');
    }
  };

  useEffect(() => {
    reloadPrompts();
  }, [reloadPrompts]);

  const allTags = [...new Set(items.flatMap((p) => p.tags || []))];
  const categoryItems = items.filter((p) => getCategory(p) === category);
  const categoryTags = [...new Set(categoryItems.flatMap((p) => p.tags || []))];

  const copyPrompt = async (content, id) => {
    try {
      await navigator.clipboard.writeText(content);
      if (id) {
        setCopiedId(id);
        clearTimeout(copyTimerRef.current);
        copyTimerRef.current = setTimeout(() => setCopiedId(null), 1500);
      }
      message.success('已复制');
    } catch {
      message.error('复制失败，请手动复制。');
    }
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
          <p>按分类和标签整理常用提示词，云端实时同步，随时查找和一键复制。</p>
        </div>
        <Button type="primary" size="large" onClick={() => edit(null)}>
          ＋ 新增提示词
        </Button>
      </div>
      <div className="motto-row">
        <div className="prompt-motto">
          <div className="prompt-motto-badge" aria-hidden="true">
            <BulbOutlined />
          </div>
          <div className="prompt-motto-text">
            <p>只测前端，是目前最直观、可对比且能反映模型真实进步的方式。</p>
            <p className="prompt-motto-emphasis">在视频里面呈现是非常有冲击力的。</p>
          </div>
        </div>
        <button
          type="button"
          className="review-flow-trigger"
          onClick={() => setReviewDrawerOpen(true)}
        >
          <span className="review-flow-icon" aria-hidden="true">
            <FileTextOutlined />
          </span>
          <span className="review-flow-copy">
            <strong>测评流程模板</strong>
            <span>查看或编辑视频 SOP 与口播框架</span>
          </span>
          <RightOutlined className="review-flow-arrow" aria-hidden="true" />
        </button>
      </div>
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
          allowClear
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
      {loading ? (
        <div className="loading-shell">
          <Spin size="large" />
        </div>
      ) : (
        <>
          <div className="prompt-grid">
            {filtered.map((p) => {
              const isCopied = copiedId === p.id;
              const isPinned = Boolean(p.pinned_at);
              return (
                <article key={p.id} className={`prompt-card${isPinned ? ' is-pinned' : ''}`}>
                  <div className="prompt-card-header">
                    <h3 className="prompt-card-title" title={p.title}>
                      {isPinned && <PushpinFilled className="prompt-pin-badge" />}
                      {p.title}
                    </h3>
                    <span className="prompt-char-count">{p.content.length} 字</span>
                  </div>
                  <Popover
                    trigger={['hover', 'click']}
                    mouseEnterDelay={0.25}
                    mouseLeaveDelay={0.2}
                    placement="top"
                    title={
                      <div className="prompt-popover-header">
                        <span>{p.title}</span>
                        <Button size="small" type="link" onClick={() => copyPrompt(p.content, p.id)}>
                          {isCopied ? '已复制' : '复制全文'}
                        </Button>
                      </div>
                    }
                    content={<div className="prompt-popover-body">{p.content}</div>}
                  >
                    <div className="prompt-card-preview">
                      <p className="prompt-content">{p.content}</p>
                    </div>
                  </Popover>
                  <div className="prompt-card-footer">
                    <div className="prompt-tags">
                      {(p.tags || []).map((t) => (
                        <span key={t} className="prompt-tag-pill">
                          {t}
                        </span>
                      ))}
                    </div>
                    <div className="prompt-card-actions">
                      <button
                        type="button"
                        className={`prompt-btn-copy${isCopied ? ' is-copied' : ''}`}
                        onClick={() => copyPrompt(p.content, p.id)}
                      >
                        {isCopied ? <CheckOutlined /> : <CopyOutlined />}
                        <span>{isCopied ? '已复制' : '复制'}</span>
                      </button>
                      <button
                        type="button"
                        className={`prompt-btn-icon prompt-btn-pin${isPinned ? ' is-pinned' : ''}`}
                        aria-label={isPinned ? '取消置顶' : '置顶'}
                        title={isPinned ? '取消置顶' : '置顶'}
                        onClick={() => handleTogglePin(p)}
                      >
                        {isPinned ? <PushpinFilled /> : <PushpinOutlined />}
                      </button>
                      <button
                        type="button"
                        className="prompt-btn-icon"
                        aria-label="编辑"
                        title="编辑"
                        onClick={() => edit(p)}
                      >
                        <EditOutlined />
                      </button>
                      <button
                        type="button"
                        className="prompt-btn-icon prompt-btn-danger"
                        aria-label="删除"
                        title="删除"
                        onClick={() =>
                          modal.confirm({
                            centered: true,
                            maskClosable: true,
                            title: `确定删除“${p.title}”吗？`,
                            okText: '删除',
                            okButtonProps: { danger: true },
                            cancelText: '取消',
                            onOk: async () => {
                              try {
                                await deletePrompt(p.id);
                                setItems((prev) => prev.filter((i) => i.id !== p.id));
                                message.success('已删除');
                              } catch (err) {
                                message.error(err?.message || '删除失败');
                                return Promise.reject();
                              }
                            },
                          })
                        }
                      >
                        <DeleteOutlined />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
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
        </>
      )}
      <Modal
        centered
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
            const payload = normalizePrompt(values);
            setSaving(true);
            try {
              if (editing) {
                const updated = normalizePrompt(await updatePrompt(editing.id, payload));
                setItems((prev) => sortPrompts(prev.map((p) => (p.id === editing.id ? updated : p))));
                message.success('已更新');
              } else {
                const created = normalizePrompt(await createPrompt(payload));
                setItems((prev) => sortPrompts([created, ...prev]));
                message.success('已保存');
              }
              setOpen(false);
            } catch (err) {
              message.error(err?.message || '保存失败，请稍后重试');
            } finally {
              setSaving(false);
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
      <ReviewFlowDrawer open={reviewDrawerOpen} onClose={() => setReviewDrawerOpen(false)} />
    </>
  );
}

function PromptsWithNeon({ onAccountChange }) {
  const { message } = App.useApp();
  const session = neonClient.auth.useSession();

  const handleSignOut = useCallback(async () => {
    try {
      await neonClient.auth.signOut();
      if (typeof session.refetch === 'function') {
        await session.refetch();
      }
      message.success('已退出登录');
    } catch (err) {
      message.error(err?.message || '退出失败');
    }
  }, [message, session]);

  if (session.isPending) {
    return (
      <div className="loading-shell">
        <Spin size="large" />
      </div>
    );
  }

  if (!session.data?.user) {
    return (
      <AuthCard
        onSuccess={async () => {
          if (typeof session.refetch === 'function') {
            await session.refetch();
          }
        }}
      />
    );
  }

  return (
    <PromptsWorkspace
      user={session.data.user}
      onSignOut={handleSignOut}
      onAccountChange={onAccountChange}
    />
  );
}

function Prompts({ onAccountChange }) {
  if (!isNeonConfigured) {
    return (
      <Alert
        type="warning"
        showIcon
        message="尚未配置 Neon 连接地址"
        description="请在本地 .env 或 GitHub Actions Variables 中配置 VITE_NEON_AUTH_URL 和 VITE_NEON_DATA_API_URL。"
      />
    );
  }
  return <PromptsWithNeon onAccountChange={onAccountChange} />;
}

const base = import.meta.env.BASE_URL;
function AppShell({ dark, setDark }) {
  const { modal } = App.useApp();
  const [accountAction, setAccountAction] = useState(null);
  const name = location.pathname.match(/\/tools\/([^/.]+)/)?.[1];

  return (
    <>
      <header className="app-header">
        <a href={base}>{name ? '← 返回工具台' : '阿超自媒体工具台'}</a>
        <div className="app-header-actions">
          {accountAction && (
            <Button
              aria-label="退出登录"
              title={`当前账号：${accountAction.email || ''}（点击退出）`}
              icon={<LogoutOutlined />}
              onClick={() =>
                modal.confirm({
                  centered: true,
                  maskClosable: true,
                  title: '确定退出当前账号吗？',
                  content: accountAction.email || '',
                  okText: '退出登录',
                  cancelText: '取消',
                  onOk: accountAction.onSignOut,
                })
              }
            />
          )}
          <Button aria-label="切换主题" onClick={() => setDark(!dark)}>
            {dark ? '☀' : '☾'}
          </Button>
        </div>
      </header>
      <main className="app-main">
        {!name ? (
          <div className="tool-grid">
            {tools.map(([id, title, description, Icon]) => (
              <a key={id} href={`${base}tools/${id}.html`}>
                <Card hoverable>
                  <div className="tool-heading">
                    <div className={`tool-icon tool-icon-${id}`}>
                      <Icon aria-hidden="true" />
                    </div>
                    <h3>{title}</h3>
                  </div>
                  <p>{description}</p>
                </Card>
              </a>
            ))}
          </div>
        ) : name === 'prompt-manager' ? (
          <Prompts onAccountChange={setAccountAction} />
        ) : (
          <ToolPage name={name} toggleTheme={() => setDark(!dark)} />
        )}
      </main>
    </>
  );
}

function Root() {
  const [dark, setDark] = useState(() => {
    try {
      return (
        (localStorage.getItem('smd.theme') ||
          (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')) === 'dark'
      );
    } catch {
      return false;
    }
  });
  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    localStorage.setItem('smd.theme', dark ? 'dark' : 'light');
  }, [dark]);
  return (
    <ConfigProvider
      locale={zhCN}
      theme={{
        algorithm: dark ? theme.darkAlgorithm : theme.defaultAlgorithm,
        token: {
          colorPrimary: '#059669',
          borderRadius: 12,
          fontFamily: '-apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif',
        },
      }}
    >
      <App>
        <AppShell dark={dark} setDark={setDark} />
      </App>
    </ConfigProvider>
  );
}
createRoot(document.getElementById('root')).render(<Root />);
