# Tagcraft

A small, dependency-free tag editor built as a native Web Component. This repository is a substantial remaster of the public [`agile8118/tags-input`](https://github.com/agile8118/tags-input) project: it replaces the dated example experience with a responsive showcase and introduces a modern `<tag-editor>` component with form submission support, accessible labels, keyboard controls, duplicate handling, and a configurable tag limit.

## Run the demo

Serve this directory with any static HTTP server (ES modules require HTTP):

```sh
npx serve .
```

Open the displayed local URL. No build step or runtime package dependencies are required.

## Use the component

```html
<script type="module" src="tag-editor.js"></script>
<tag-editor name="topics" value="design, accessibility" max-tags="8"
  placeholder="Type a tag and press Enter…"></tag-editor>
```

The component submits a hidden form field using its `name`. Commit a tag with **Enter** or a comma; remove one with its adjacent remove button or press **Backspace** when the entry is empty. Values are comma-separated. Duplicate values are ignored case-insensitively.

```js
const editor = document.querySelector('tag-editor');
editor.value = 'research, prototyping';
console.log(editor.tags); // ['research', 'prototyping']
editor.addEventListener('change', event => console.log(event.target.value));
```

The `value` property is a comma-separated string and `tags` is an array. The `max-tags` attribute limits the number of accepted entries. Standard `input` and `change` events bubble and are composed.

## Attribution and license

This remaster builds on the concept and source project [`agile8118/tags-input`](https://github.com/agile8118/tags-input), itself associated with the upstream [`developit/tags-input`](https://github.com/developit/tags-input) project. Original MIT notices are retained in [`LICENSE`](LICENSE), including the required copyright notice for Jason Miller. The retained legacy implementation under `src/` and bundled legacy files remain subject to that notice. New remaster code is also provided under the MIT License; see `LICENSE` for terms.

This is an independent community remaster, not an official release of the original project or its author.

## Tests and releases

Run the unit suite locally with `npm ci` followed by `npm test`. The tests use Node's built-in test runner and jsdom; no browser binary is needed. GitHub Actions runs the suite on Node.js 20 and 22 for pushes to `main`, pull requests targeting `main`, and manual workflow dispatches. To publish a GitHub Release with an attached npm package archive, push a version tag such as `v2.1.0`; the release job runs only after the test matrix passes.
