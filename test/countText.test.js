import test from 'node:test';
import assert from 'node:assert/strict';
import { countText } from '../src/lib/countText.js';

test('清空后所有结果为零', () => {
  assert.deepEqual(Object.values(countText('')), Array(9).fill(0));
});

test('空格、制表符和换行只计入字节数', () => {
  const stats = countText('  \t\n　');
  assert.equal(stats.total, 0);
  assert.equal(stats.chineseSymbols, 0);
  assert.equal(stats.utf8Bytes, 7);
  assert.equal(stats.gbkBytes, 6);
});

test('中英混排，区分标点、字母、单词和数字', () => {
  assert.deepEqual(countText('A2 AI Agent 和 GPT-4.5。'), {
    total: 9,
    han: 1,
    chineseSymbols: 1,
    letters: 11,
    words: 4,
    foreignSymbols: 2,
    digits: 3,
    utf8Bytes: 26,
    gbkBytes: 24,
  });
});

test('中英文标点逐个计数，换行分隔英文单词', () => {
  assert.deepEqual(countText("你好，世界！Hello\nworld 123 45.6 A2 abc-def can't!\n"), {
    total: 19,
    han: 4,
    chineseSymbols: 2,
    letters: 21,
    words: 7,
    foreignSymbols: 4,
    digits: 7,
    utf8Bytes: 57,
    gbkBytes: 51,
  });
});

test('数字串、小数和千分位作为整体计入总字数', () => {
  const stats = countText('2026 1,234.56 08:30');
  assert.equal(stats.total, 5);
  assert.equal(stats.digits, 14);
  assert.equal(stats.foreignSymbols, 3);
  assert.equal(stats.words, 0);
});

test('扩展汉字和表情不会被拆成两个字，UTF-8 用真实字节数', () => {
  const stats = countText('𠮷😀');
  assert.equal(stats.total, 2);
  assert.equal(stats.han, 1);
  assert.equal(stats.utf8Bytes, 8);
  assert.equal(stats.gbkBytes, 4);
});

test('汉字〇和中文成对标点分开计数', () => {
  const stats = countText('《二〇二六》：“你好……”');
  assert.equal(stats.han, 6);
  assert.equal(stats.chineseSymbols, 7);
  assert.equal(stats.total, 13);
});
