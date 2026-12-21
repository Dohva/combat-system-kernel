// Run the content linter from the command line: npm run lint:content
import { lintContent } from '../kernel/lint.js';
import { content, customEvents } from '../content/gauntlet.js';
import { rules } from '../game/run.js';

const errors = lintContent(rules, content, customEvents);
if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}
console.log(`Content OK: ${Object.keys(content.attachments).length} attachments, ${Object.keys(content.actions).length} actions, ${Object.keys(content.templates).length} templates.`);
