import { greet } from './greet.ts';
import { loadSettings, saveSettings } from './settings.ts';

function find<T extends Element>(selector: string, type: new () => T): T {
  const element = document.querySelector(selector);
  if (!(element instanceof type)) {
    throw new Error(`the page has no ${selector}`);
  }
  return element;
}

const field = find('#name', HTMLInputElement);
const title = find('#title', HTMLHeadingElement);
const greeting = find('#greeting', HTMLOutputElement);
const notice = find('#notice', HTMLParagraphElement);

const longFrom = 20;

function show(): void {
  greeting.value = greet(field.value.trim() || field.placeholder);
  title.toggleAttribute('data-long', greeting.value.length > longFrom);
}

field.value = loadSettings().name;
show();

field.addEventListener('input', () => {
  show();
  notice.textContent = saveSettings({ name: field.value.trim() }) ? '' : 'Not saved';
});
