import test, { before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

let document;
let window;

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
  await import('../tag-editor.js');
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
