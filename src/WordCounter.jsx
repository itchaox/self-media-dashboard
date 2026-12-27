import React, { useMemo, useRef, useState } from 'react';
import { App, Button, Card, Space } from 'antd';
import {
  ClearOutlined,
  CopyOutlined,
  SafetyCertificateOutlined,
  SnippetsOutlined,
} from '@ant-design/icons';
import { countText } from './lib/countText';
import './word-counter.css';

const details = [
  ['han', '总汉字数'],
  ['chineseSymbols', '汉字符号'],
  ['letters', '外文字母'],
  ['words', '外文单词'],
  ['foreignSymbols', '外文符号'],
  ['digits', '数字'],
  ['utf8Bytes', 'UTF-8 字节数'],
  ['gbkBytes', 'GBK 字节数（估算）'],
];

export default function WordCounter() {
  const { message } = App.useApp();
  const [text, setText] = useState('');
  const editor = useRef(null);
  const stats = useMemo(() => countText(text), [text]);

  async function paste() {
    try {
      const value = await navigator.clipboard.readText();
      if (value) {
        setText(value.replace(/\r\n?/g, '\n'));
      } else {
        message.info('剪贴板里没有文本');
      }
    } catch {
      message.warning('无法读取剪贴板，请在输入框内按 ⌘V、Ctrl+V 或长按粘贴');
    }
    editor.current.focus();
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      message.success('已复制全文');
    } catch {
      editor.current.select();
      message.warning('已选中全文，请手动复制');
    }
  }

  return (
    <section className="word-counter">
      <h1>字数统计</h1>
      <div className="counter-layout">
        <Card
          className="counter-editor"
          title={<label htmlFor="counter-text">文案内容</label>}
          extra={
            <Space>
              <Button
                type="primary"
                icon={<SnippetsOutlined />}
                title={text ? '用剪贴板文本替换当前文案' : undefined}
                onClick={paste}
              >
                粘贴
              </Button>
              <Button
                danger
                icon={<ClearOutlined />}
                disabled={!text}
                onClick={() => {
                  setText('');
                  editor.current.focus();
                }}
              >
                清空
              </Button>
            </Space>
          }
        >
          <textarea
            ref={editor}
            id="counter-text"
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder="在这里输入或粘贴文案，实时查看字数…"
            spellCheck={false}
          />
          <div className="counter-footer">
            <span>
              <SafetyCertificateOutlined /> 本地统计，文案不上传
            </span>
            <Button type="text" icon={<CopyOutlined />} onClick={copy} disabled={!text}>
              复制全文
            </Button>
          </div>
        </Card>

        <Card className="counter-results" role="region" aria-label="统计结果">
          <div className="counter-summary">
            <div>
              <span>总字数</span>
              <output htmlFor="counter-text" aria-label="总字数">
                {stats.total}
              </output>
            </div>
            <p>不计空白，英文单词和连续数字各算 1 字。</p>
          </div>
          <dl>
            {details.map(([key, label]) => (
              <div key={key} className={key === 'utf8Bytes' ? 'counter-bytes' : undefined}>
                <dt>{label}</dt>
                <dd>{stats[key]}</dd>
              </div>
            ))}
          </dl>
        </Card>
      </div>
    </section>
  );
}
