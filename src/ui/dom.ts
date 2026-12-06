/** DOM 查询助手：找不到直接抛错，让缺元素在启动瞬间暴露而不是半路哑掉 */
export function $<T extends Element>(sel: string): T {
  const el = document.querySelector(sel);
  if (!el) throw new Error(`缺少 DOM 元素 ${sel}`);
  return el as T;
}
