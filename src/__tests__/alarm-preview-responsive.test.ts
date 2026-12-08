import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { ALARM_SOUNDS } from '../lib/sound.ts';

const ROOT = path.resolve(import.meta.dirname, '..', '..');

function readRel(relPath: string): string {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

test('Alarm preview bar CSS rules enforce flex-wrap, min-width: 0, ellipsis truncation, and non-shrinking action buttons', () => {
  const css = readRel('src/index.css');

  assert.ok(css.includes('.luminca-alarm-preview-row'));
  assert.ok(css.includes('.luminca-sound-selector'));
  assert.ok(css.includes('.luminca-alarm-preview-actions'));

  const rowBlock = css.slice(
    css.indexOf('.luminca-alarm-preview-row'),
    css.indexOf('.luminca-sound-selector'),
  );
  assert.ok(rowBlock.includes('flex-wrap: wrap'));
  assert.ok(rowBlock.includes('width: 100%'));
  assert.ok(rowBlock.includes('max-width: 100%'));
  assert.ok(rowBlock.includes('min-width: 0'));
  assert.ok(rowBlock.includes('box-sizing: border-box'));

  const selectBlock = css.slice(
    css.indexOf('.luminca-sound-selector'),
    css.indexOf('.luminca-alarm-preview-actions'),
  );
  assert.ok(selectBlock.includes('min-width: 0'));
  assert.ok(selectBlock.includes('max-width: 100%'));
  assert.ok(selectBlock.includes('overflow: hidden'));
  assert.ok(selectBlock.includes('text-overflow: ellipsis'));
  assert.ok(selectBlock.includes('white-space: nowrap'));
  assert.ok(selectBlock.includes('box-sizing: border-box'));

  const actionsBlock = css.slice(
    css.indexOf('.luminca-alarm-preview-actions'),
    css.indexOf('.luminca-alarm-preview-actions > button') + 90,
  );
  assert.ok(actionsBlock.includes('flex-shrink: 0'));
  assert.ok(actionsBlock.includes('white-space: nowrap'));
});

test('AlarmSoundSelector, Card primitives, and TimerView preserve containment and all 10 alarms', () => {
  const selector = readRel('src/components/tasks/AlarmSoundSelector.tsx');
  const card = readRel('src/components/ui/card.tsx');
  const timerView = readRel('src/components/views/TimerView.tsx');

  // Card and CardContent prevent grid/flex child blow-out
  assert.ok(card.includes('min-w-0'));
  assert.ok(card.includes('max-w-full'));
  assert.ok(card.includes('box-border'));

  // AlarmSoundSelector uses responsive wrapping row instead of non-wrapping sm:flex-row
  assert.ok(selector.includes('luminca-alarm-preview-row'));
  assert.ok(selector.includes('luminca-sound-selector'));
  assert.ok(selector.includes('luminca-alarm-preview-actions'));
  assert.equal(selector.includes('sm:flex-row'), false);

  // Action buttons stay unclipped with whitespace-nowrap and shrink-0
  assert.ok(selector.includes('Play Preview'));
  assert.ok(selector.includes('Stop Preview'));
  assert.ok(selector.includes('whitespace-nowrap'));
  assert.ok(selector.includes('shrink-0'));

  // TimerView grid and Alarm Sound & Volume card constrain children within boundaries
  assert.ok(timerView.includes('grid w-full max-w-full min-w-0 grid-cols-1 gap-6 lg:grid-cols-12'));
  assert.ok(timerView.includes('luminca-glass-card min-w-0 lg:col-span-6'));

  // All 10 alarm options remain defined cleanly (including long Piano Notes description)
  assert.equal(ALARM_SOUNDS.length, 10);
  assert.ok(
    ALARM_SOUNDS.some(
      (sound) =>
        sound.name === 'Piano Notes' && sound.description.length >= 25,
    ),
  );
});
