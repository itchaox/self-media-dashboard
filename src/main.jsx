import React, { useState, useEffect, useCallback } from 'react';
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
  Tag,
  Card,
  Empty,
  Tabs,
  Radio,
  Space,
  Popover,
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
  deletePrompt,
} from './lib/neon';
import {
  CompressOutlined,
  MailOutlined,
  SnippetsOutlined,
  CodeOutlined,
  VideoCameraOutlined,
  PictureOutlined,
  LogoutOutlined,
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

function PromptsWorkspace({ user, onSignOut }) {
  const { message, modal } = App.useApp();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [category, setCategory] = useState(promptCategories[0].value);
  const [query, setQuery] = useState('');
  const [tag, setTag] = useState();
  const [editing, setEditing] = useState(null);
  const [open, setOpen] = useState(false);
  const [form] = Form.useForm();

  const reloadPrompts = useCallback(async () => {
    setLoading(true);
    try {
      const rows = await listPrompts();
      setItems(rows.map(normalizePrompt));
    } catch (err) {
      message.error(err?.message || '加载提示词失败');
    } finally {
      setLoading(false);
    }
  }, [message]);

  useEffect(() => {
    reloadPrompts();
  }, [reloadPrompts]);

  const allTags = [...new Set(items.flatMap((p) => p.tags || []))];
  const categoryItems = items.filter((p) => getCategory(p) === category);
  const categoryTags = [...new Set(categoryItems.flatMap((p) => p.tags || []))];

  const copyPrompt = async (content) => {
    try {
      await navigator.clipboard.writeText(content);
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
        <Space wrap>
          <Button
            size="large"
            icon={<LogoutOutlined />}
            title={`当前账号：${user.email || ''}`}
            onClick={() =>
              modal.confirm({
                title: '确定退出当前账号吗？',
                content: user.email || '',
                okText: '退出登录',
                cancelText: '取消',
                onOk: onSignOut,
              })
            }
          >
            退出
          </Button>
          <Button type="primary" size="large" onClick={() => edit(null)}>
            ＋ 新增提示词
          </Button>
        </Space>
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
            {filtered.map((p) => (
              <Card
                key={p.id}
                title={p.title}
                actions={[
                  <Button type="text" onClick={() => copyPrompt(p.content)}>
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
                <Popover
                  trigger={['hover', 'click']}
                  mouseEnterDelay={0.25}
                  mouseLeaveDelay={0.2}
                  placement="top"
                  title={
                    <div className="prompt-popover-header">
                      <span>{p.title}</span>
                      <Button size="small" type="link" onClick={() => copyPrompt(p.content)}>
                        复制全文
                      </Button>
                    </div>
                  }
                  content={<div className="prompt-popover-body">{p.content}</div>}
                >
                  <p className="prompt-content">{p.content}</p>
                </Popover>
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
        </>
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
            const payload = normalizePrompt(values);
            setSaving(true);
            try {
              if (editing) {
                const updated = normalizePrompt(await updatePrompt(editing.id, payload));
                setItems((prev) => prev.map((p) => (p.id === editing.id ? updated : p)));
                message.success('已更新');
              } else {
                const created = normalizePrompt(await createPrompt(payload));
                setItems((prev) => [created, ...prev]);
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
    </>
  );
}

function PromptsWithNeon() {
  const { message } = App.useApp();
  const session = neonClient.auth.useSession();

  const handleSignOut = async () => {
    try {
      await neonClient.auth.signOut();
      if (typeof session.refetch === 'function') {
        await session.refetch();
      }
      message.success('已退出登录');
    } catch (err) {
      message.error(err?.message || '退出失败');
    }
  };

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

  return <PromptsWorkspace user={session.data.user} onSignOut={handleSignOut} />;
}

function Prompts() {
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
  return <PromptsWithNeon />;
}

const base = import.meta.env.BASE_URL;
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
  const name = location.pathname.match(/\/tools\/([^/.]+)/)?.[1];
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
        <header className="app-header">
          <a href={base}>{name ? '← 返回工具台' : '阿超自媒体工具台'}</a>
          <Button aria-label="切换主题" onClick={() => setDark(!dark)}>
            {dark ? '☀' : '☾'}
          </Button>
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
            <Prompts />
          ) : (
            <ToolPage name={name} toggleTheme={() => setDark(!dark)} />
          )}
        </main>
      </App>
    </ConfigProvider>
  );
}
createRoot(document.getElementById('root')).render(<Root />);
