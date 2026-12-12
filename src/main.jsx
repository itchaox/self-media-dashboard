import React, { useState, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { ConfigProvider, App, Button, Input, Select, Modal, Form, Tag, Card, Empty, Tabs, Radio, theme } from 'antd';
import zhCN from 'antd/locale/zh_CN';
import ToolPage from './ToolPage';
import {
  CompressOutlined,
  MailOutlined,
  SnippetsOutlined,
  CodeOutlined,
  VideoCameraOutlined,
  PictureOutlined,
} from '@ant-design/icons';

import './style.css';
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

function Prompts() {
  const { message, modal } = App.useApp();
  const [items, setItems] = useState(() => read('smd.prompts.v1', []));
  const [category, setCategory] = useState(promptCategories[0].value);
  const [query, setQuery] = useState('');
  const [tag, setTag] = useState();
  const [editing, setEditing] = useState(null);
  const [open, setOpen] = useState(false);
  const [form] = Form.useForm();

  const allTags = [...new Set(items.flatMap((p) => p.tags || []))];
  const categoryItems = items.filter((p) => getCategory(p) === category);
  const categoryTags = [...new Set(categoryItems.flatMap((p) => p.tags || []))];

  const persist = (next) => {
    try {
      localStorage.setItem('smd.prompts.v1', JSON.stringify(next));
      setItems(next);
      return true;
    } catch {
      message.error('保存失败，请检查浏览器存储空间。');
      return false;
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
          <p>按分类和标签整理常用提示词，随时查找和一键复制。</p>
        </div>
        <Button type="primary" size="large" onClick={() => edit(null)}>
          ＋ 新增提示词
        </Button>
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
                    onOk: () => {
                      if (!persist(items.filter((i) => i.id !== p.id))) return Promise.reject();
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
        onCancel={() => setOpen(false)}
        onOk={() => form.submit()}
        okText="保存"
        cancelText="取消"
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={(values) => {
            const item = {
              ...values,
              title: values.title.trim(),
              category: values.category,
              content: values.content.trim(),
              tags: [...new Set(values.tags || [])],
              id: editing?.id || crypto.randomUUID(),
            };
            if (persist(editing ? items.map((p) => (p.id === editing.id ? item : p)) : [item, ...items])) {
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
    </>
  );
}
const base=import.meta.env.BASE_URL;
function Root(){const [dark,setDark]=useState(()=>{try{return (localStorage.getItem('smd.theme')|| (matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'))==='dark'}catch{return false}});const name=location.pathname.match(/\/tools\/([^/.]+)/)?.[1];useEffect(()=>{document.documentElement.classList.toggle('dark',dark);localStorage.setItem('smd.theme',dark?'dark':'light')},[dark]);return <ConfigProvider locale={zhCN} theme={{algorithm:dark?theme.darkAlgorithm:theme.defaultAlgorithm,token:{colorPrimary:'#059669',borderRadius:12,fontFamily:'-apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif'}}}><App><header className="app-header"><a href={base}>{name?'← 返回工具台':'阿超自媒体工具台'}</a><Button aria-label="切换主题" onClick={()=>setDark(!dark)}>{dark?'☀':'☾'}</Button></header><main className="app-main">{!name?<div className="tool-grid">{tools.map(([id,title,description,Icon])=><a key={id} href={`${base}tools/${id}.html`}><Card hoverable><div className="tool-heading"><div className={`tool-icon tool-icon-${id}`}><Icon aria-hidden="true" /></div><h3>{title}</h3></div><p>{description}</p></Card></a>)}</div>:name==='prompt-manager'?<Prompts/>:<ToolPage name={name} toggleTheme={()=>setDark(!dark)}/>}</main></App></ConfigProvider>}
createRoot(document.getElementById('root')).render(<Root/>);
