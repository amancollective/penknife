// Just enough of a DOM for the sidebar tests, so they run in plain Node.
class Node {
  constructor(doc) { this.ownerDocument = doc; this.parent = null; }
}
class Text extends Node {
  constructor(doc, text) { super(doc); this.nodeType = 3; this.data = text; }
  get textContent() { return this.data; }
}
class Element extends Node {
  constructor(doc, tag) {
    super(doc); this.nodeType = 1; this.tagName = tag.toUpperCase();
    this.childNodes = []; this.attributes = {}; this.listeners = {}; this.className = '';
    this.checked = false; this.value = '';
  }
  append(...nodes) { for (const n of nodes) { n.parent = this; this.childNodes.push(n); if (this.tagName === 'TEXTAREA' && n.nodeType === 3) this.value += n.data; } }
  replaceChildren(...nodes) { this.childNodes = []; this.append(...nodes); }
  setAttribute(k, v) { this.attributes[k] = String(v); if (k === 'checked') this.checked = true; if (k === 'value') this.value = String(v); }
  getAttribute(k) { return this.attributes[k] ?? null; }
  addEventListener(type, fn) { (this.listeners[type] ||= []).push(fn); }
  set textContent(t) { this.childNodes = []; this.append(new Text(this.ownerDocument, t)); }
  get textContent() { return this.childNodes.map(c => c.textContent).join(''); }
  get children() { return this.childNodes.filter(c => c.nodeType === 1); }
  fire(type, extra = {}) {
    const e = { type, target: this, preventDefault() { this.defaultPrevented = true; }, ...extra };
    for (const fn of this.listeners[type] || []) fn(e);
    return e;
  }
  *walk() { for (const c of this.children) { yield c; yield* c.walk(); } }
  findAll(pred) { return [...this.walk()].filter(pred); }
  find(pred) { return this.findAll(pred)[0]; }
  byClass(c) { return this.findAll(e => e.className.split(' ').includes(c)); }
  byText(tag, text) { return this.find(e => e.tagName === tag.toUpperCase() && e.textContent.includes(text)); }
}
export function makeDocument() {
  const doc = { createElement: tag => new Element(doc, tag), createTextNode: t => new Text(doc, t) };
  return doc;
}
