const utf8 = new TextEncoder();

export function countText(text) {
  const count = (pattern) => text.match(pattern)?.length ?? 0;

  return {
    // 数字之间的点和逗号不拆分数字，例如 1,234.56 整体计 1 字。
    total: count(/\p{Script=Latin}+|\d+(?:[.,]\d+)*|\S/gu),
    han: count(/\p{Script=Han}/gu),
    chineseSymbols: count(/[、。〃〈-】〔-〟〰〽！-／：-＠［-｀｛-･·—–‘’“”…￥]/gu),
    letters: count(/\p{Script=Latin}/gu),
    // A2、B2B 等词中的数字单独计入总字数，外文单词仍各计 1 个。
    words: text.replace(/[\d_]/g, '').match(/\p{Script=Latin}+/gu)?.length ?? 0,
    foreignSymbols: count(/[\x21-\x2f\x3a-\x40\x5b-\x60\x7b-\x7e]/g),
    digits: count(/\d/g),
    utf8Bytes: utf8.encode(text).length,
    // GBK 估算：ASCII 占 1 字节，其他字符占 2。补充平面字符在 JS 中已占两个码元。
    gbkBytes: text.length + count(/[\u0080-\uffff]/gu),
  };
}
