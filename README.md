# Tagcraft

Tagcraft contains a browser demo and a `<tag-editor>` Web Component. The component is implemented in `tag-editor.js` and has no runtime package dependencies. The demo stylesheet loads web fonts from Google Fonts.

## Run the demo

Use Node.js and npm, then start the included static server:

```sh
npm run serve
```

Open `http://localhost:4173` in a browser. There is no build step.

## Use the component

Load the module and add the element to a page:

```html
<script type="module" src="tag-editor.js"></script>
<tag-editor name="topics" value="design, accessibility" max-tags="8"
  placeholder="Type a tag and press Enter…"></tag-editor>
```

The element is form-associated and submits its comma-separated value under the `name` attribute in browsers that support form-associated custom elements. Add a tag with **Enter** or a comma. Remove the last tag with **Backspace** when the entry is empty, or remove an individual tag with its button. Duplicate tags are ignored without regard to letter case. `max-tags` sets the maximum number of tags.

The `value` property is a comma-separated string; `tags` returns an array copy. Setting either property updates the component value. Successful tag additions and removals dispatch bubbling, composed `input` and `change` events.

```js
const editor = document.querySelector('tag-editor');
editor.value = 'research, prototyping';
console.log(editor.tags); // ['research', 'prototyping']
editor.addEventListener('change', event => console.log(event.target.value));
```

## Tests

Install the locked development dependencies and run the Node.js test suite:

```sh
npm ci
npm test
```

Tests use Node's built-in test runner and jsdom. `npm test` also prints Node's built-in coverage report. The suite covers value parsing and clearing, duplicate handling, zero/fractional/invalid limits, keyboard no-ops and actions, paste behavior, removal controls, events, form-value synchronization, dynamic attributes, demo preview updates, and clipboard success and failure.

## GitHub Actions

`.github/workflows/ci-cd.yml` runs tests on Node.js 20 and 22 for pushes to `main`, pull requests targeting `main`, and manual dispatches. Pushing a tag whose name begins with `v` (for example, `v2.1.0`) triggers a GitHub Release with generated release notes and an attached `.tgz` package archive, after the test matrix passes.

## License and source notices

The project declares the MIT License. This repository retains original MIT-licensed source files; see [`LICENSE`](LICENSE) for the applicable copyright and permission notice. Keep that notice with copies or substantial portions of those files. New and modified project files are distributed under the repository's declared MIT license.
