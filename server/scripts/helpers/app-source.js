// 网页主程序 app.js 从 2026-12 起按职责拆成多个普通脚本：app-*.js 在 index.html 里紧挨着先于 app.js 加载，
// 顶层声明照常在全局共享（见 docs/app-split.md）。测试按函数名从源码里截取代码时，用这里拼好的完整源码，
// 函数搬到哪个文件都能找到。顺序与 index.html 的加载顺序一致。
import { readFile } from 'node:fs/promises';

const webRoot = new URL('../../../web/', import.meta.url);

export async function appSourceFiles() {
  const html = await readFile(new URL('index.html', webRoot), 'utf8');
  const files = [...html.matchAll(/<script src="(app(?:-[a-z0-9-]+)?\.js)(?:\?[^"]*)?"><\/script>/g)].map(match => match[1]);
  if (!files.includes('app.js')) throw new Error('index.html 没有加载 app.js');
  return files;
}

export async function readAppSource() {
  const files = await appSourceFiles();
  const sources = await Promise.all(files.map(file => readFile(new URL(file, webRoot), 'utf8')));
  return sources.join('\n');
}
