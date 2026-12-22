import test, { before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

let document;
let window;
let initDemo;

before(async () => {
  const dom = new JSDOM('<!doctype html><html><body></body></html>', {
    url: 'http://localhost/',
    pretendToBeVisual: true
  });
  window = dom.window;
  document = window.document;
  globalThis.window = window;
  globalThis.document = document;
  globalThis.HTMLElement = window.HTMLElement;
  globalThis.Event = window.Event;
  globalThis.customElements = window.customElements;
  Object.defineProperty(globalThis, 'navigator', { value: window.navigator, configurable: true });

  // jsdom does not yet implement ElementInternals; capture the form value call.
  window.HTMLElement.prototype.attachInternals = function attachInternals() {
    return { setFormValue: value => { this._submittedFormValue = value; } };
  };
  ({ initDemo } = await import('../tag-editor.js'));
});

beforeEach(() => {
  document.body.replaceChildren();
});

function createEditor(attributes = {}) {
  const editor = document.createElement('tag-editor');
  for (const [name, value] of Object.entries(attributes)) editor.setAttribute(name, value);
  document.body.append(editor);
  return editor;
}

function press(editor, key) {
  const event = new window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
  editor._entry.dispatchEvent(event);
  return event;
}

test('parses initial comma-separated values and removes whitespace and duplicates', () => {
  const editor = createEditor({ value: '  design, access, DESIGN, , research ' });
  assert.deepEqual(editor.tags, ['design', 'access', 'research']);
  assert.equal(editor.value, 'design, access, research');
});

test('value and tags properties stay normalized and return a defensive array', () => {
  const editor = createEditor();
  editor.value = 'alpha, beta, alpha';
  assert.deepEqual(editor.tags, ['alpha', 'beta']);
  const exposed = editor.tags;
  exposed.push('outside mutation');
  assert.deepEqual(editor.tags, ['alpha', 'beta']);
  editor.tags = [' one ', 'two', 'ONE'];
  assert.equal(editor.value, 'one, two');
});

test('Enter commits a tag and emits bubbling input and change events', () => {
  const editor = createEditor();
  const events = [];
  editor.addEventListener('input', event => events.push(event.type));
  editor.addEventListener('change', event => events.push(event.type));
  editor._entry.value = '  accessible  ';
  const event = press(editor, 'Enter');
  assert.equal(event.defaultPrevented, true);
  assert.deepEqual(editor.tags, ['accessible']);
  assert.deepEqual(events, ['input', 'change']);
  assert.equal(editor._entry.value, '');
});

test('comma commits text and comma-separated paste candidates', () => {
  const editor = createEditor();
  editor._entry.value = 'first, second';
  press(editor, ',');
  assert.deepEqual(editor.tags, ['first', 'second']);
});

test('rejects duplicate tags case-insensitively without changing the value', () => {
  const editor = createEditor({ value: 'JavaScript' });
  editor._entry.value = 'javascript';
  press(editor, 'Enter');
  assert.deepEqual(editor.tags, ['JavaScript']);
  assert.match(editor._live.textContent, /duplicate/i);
});

test('respects max-tags both for initial values and new entries', () => {
  const editor = createEditor({ 'max-tags': '2', value: 'one, two, three' });
  assert.deepEqual(editor.tags, ['one', 'two']);
  editor._entry.value = 'four';
  press(editor, 'Enter');
  assert.deepEqual(editor.tags, ['one', 'two']);
});

test('Backspace on an empty input removes the last tag', () => {
  const editor = createEditor({ value: 'one, two' });
  press(editor, 'Backspace');
  assert.deepEqual(editor.tags, ['one']);
});

test('remove API ignores invalid indexes and removes valid tags', () => {
  const editor = createEditor({ value: 'one, two' });
  editor.remove(-1);
  editor.remove(5);
  assert.deepEqual(editor.tags, ['one', 'two']);
  editor.remove(0);
  assert.deepEqual(editor.tags, ['two']);
});

test('remove buttons expose an accessible label and remove the matching chip', () => {
  const editor = createEditor({ value: 'one, two' });
  const button = editor._chips.querySelector('button');
  assert.equal(button.getAttribute('aria-label'), 'Remove one');
  button.click();
  assert.deepEqual(editor.tags, ['two']);
});

test('synchronizes the component value with its native form value', () => {
  const editor = createEditor({ name: 'labels', value: 'a, b' });
  assert.equal(editor._submittedFormValue, 'a, b');
  editor.value = 'c';
  assert.equal(editor._submittedFormValue, 'c');
});

test('placeholder and disabled attributes are reflected on the entry', () => {
  const editor = createEditor({ placeholder: 'Add a tag', disabled: '' });
  assert.equal(editor._entry.placeholder, 'Add a tag');
  assert.equal(editor._entry.disabled, true);
  editor.removeAttribute('disabled');
  assert.equal(editor._entry.disabled, false);
});

test('empty Enter and comma do not create tags or emit value events', () => {
  const editor = createEditor();
  let eventCount = 0;
  editor.addEventListener('input', () => eventCount++);
  editor.addEventListener('change', () => eventCount++);
  assert.equal(press(editor, 'Enter').defaultPrevented, true);
  assert.equal(press(editor, ',').defaultPrevented, true);
  assert.deepEqual(editor.tags, []);
  assert.equal(eventCount, 0);
});

test('unrelated keys and Backspace with text do not alter tags', () => {
  const editor = createEditor({ value: 'keep' });
  editor._entry.value = 'still typing';
  press(editor, 'Backspace');
  press(editor, 'ArrowLeft');
  assert.deepEqual(editor.tags, ['keep']);
  assert.equal(editor._entry.value, 'still typing');
});

test('comma-separated paste is committed after the paste event; single values remain editable', async () => {
  const editor = createEditor();
  editor._entry.value = 'one, two';
  editor._entry.dispatchEvent(new window.Event('paste', { bubbles: true }));
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.deepEqual(editor.tags, ['one', 'two']);
  editor._entry.value = 'unfinished';
  editor._entry.dispatchEvent(new window.Event('paste', { bubbles: true }));
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.deepEqual(editor.tags, ['one', 'two']);
  assert.equal(editor._entry.value, 'unfinished');
});

test('value, placeholder, name, and max-tags attributes update after connection', () => {
  const editor = createEditor({ name: 'first', placeholder: 'Initial' });
  editor.setAttribute('value', 'new, values');
  editor.setAttribute('placeholder', 'Updated');
  editor.setAttribute('name', 'updated-name');
  assert.deepEqual(editor.tags, ['new', 'values']);
  assert.equal(editor._entry.placeholder, 'Updated');
  assert.equal(editor._form.name, 'updated-name');
  editor.setAttribute('max-tags', '1');
  editor.value = 'one, two';
  assert.deepEqual(editor.tags, ['one']);
  editor.removeAttribute('value');
  assert.deepEqual(editor.tags, []);
});

test('max-tags supports zero, floors fractions, and treats invalid or missing values as unlimited', () => {
  const none = createEditor({ 'max-tags': '0' });
  none._entry.value = 'blocked';
  press(none, 'Enter');
  assert.equal(none.maxTags, 0);
  assert.deepEqual(none.tags, []);

  const fractional = createEditor({ 'max-tags': '2.8' });
  assert.equal(fractional.maxTags, 2);
  fractional.value = 'a, b, c';
  assert.deepEqual(fractional.tags, ['a', 'b']);

  const invalid = createEditor({ 'max-tags': 'not-a-number' });
  assert.equal(invalid.maxTags, Infinity);
  invalid.value = 'a, b, c';
  assert.equal(invalid.tags.length, 3);
  const unlimited = createEditor();
  assert.equal(unlimited.maxTags, Infinity);
});

test('empty value assignment clears tags and synchronizes submitted value', () => {
  const editor = createEditor({ name: 'labels', value: 'initial' });
  editor.value = '';
  assert.deepEqual(editor.tags, []);
  assert.equal(editor._submittedFormValue, '');
  editor.value = null;
  assert.equal(editor.value, '');
});

test('remove on an empty list and out-of-range indexes are no-ops', () => {
  const editor = createEditor();
  let eventCount = 0;
  editor.addEventListener('change', () => eventCount++);
  editor.remove(0);
  editor.remove(-1);
  assert.equal(eventCount, 0);
});

test('changing disabled and placeholder attributes keeps the internal controls synchronized', () => {
  const editor = createEditor();
  editor.setAttribute('disabled', '');
  editor.setAttribute('placeholder', 'Next tag');
  assert.equal(editor._entry.disabled, true);
  assert.equal(editor._form.disabled, true);
  assert.equal(editor._entry.placeholder, 'Next tag');
  editor.removeAttribute('disabled');
  assert.equal(editor._entry.disabled, false);
  assert.equal(editor._form.disabled, false);
});

test('demo updates its preview and handles clipboard success and failure', async () => {
  const editor = createEditor({ id: 'topics', value: 'design, accessibility', 'max-tags': '8' });
  const count = document.createElement('span'); count.id = 'count'; document.body.append(count);
  const value = document.createElement('code'); value.id = 'value'; document.body.append(value);
  const button = document.createElement('button'); button.id = 'copy'; button.textContent = 'Copy value'; document.body.append(button);
  Object.defineProperty(window.navigator, 'clipboard', {
    configurable: true,
    value: { writeText: async () => {} }
  });
  const originalSetTimeout = globalThis.setTimeout;
  globalThis.setTimeout = callback => { callback(); return 0; };
  try {
    assert.equal(initDemo(document), true);
    assert.equal(count.textContent, '2 of 8 tags');
    assert.equal(value.textContent, 'design, accessibility');
    editor._entry.value = 'web components';
    press(editor, 'Enter');
    assert.equal(count.textContent, '3 of 8 tags');
    assert.equal(value.textContent, 'design, accessibility, web components');
    button.click();
    await Promise.resolve();
    await Promise.resolve();
    assert.equal(button.textContent, 'Copy value');

    window.navigator.clipboard.writeText = async () => { throw new Error('clipboard denied'); };
    button.click();
    await Promise.resolve();
    await Promise.resolve();
    assert.equal(button.textContent, 'Copy unavailable');
  } finally {
    globalThis.setTimeout = originalSetTimeout;
    delete window.navigator.clipboard;
  }
});

test('demo initializer returns false when required elements are missing', () => {
  assert.equal(initDemo(document), false);
  const incomplete = document.createElement('div');
  const editor = document.createElement('tag-editor');
  editor.id = 'topics';
  incomplete.append(editor);
  assert.equal(initDemo(incomplete), false);
});
