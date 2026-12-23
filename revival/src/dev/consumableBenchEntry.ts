import '../style.css';
import { mountConsumableBench } from './consumableBench';

const root = document.createElement('main');
root.className = 'shell dev-consumable-bench';
root.setAttribute('aria-labelledby', 'dev-bench-title');
const header = document.createElement('header');
const eyebrow = document.createElement('div'); eyebrow.className = 'eyebrow'; eyebrow.textContent = 'OWNER QA ONLY · ISOLATED FIXTURE';
const title = document.createElement('h1'); title.id = 'dev-bench-title'; title.textContent = 'Consumable QA Bench';
const intro = document.createElement('p'); intro.textContent = 'Separate diagnostic build. Uses production consumable reducers against a deterministic in-memory roster; it has no game entry, local save access, engine, or run progression.';
header.append(eyebrow, title, intro);
const content = document.createElement('section'); content.id = 'dev-bench-content';
root.append(header, content); document.body.append(root);
mountConsumableBench(content);
