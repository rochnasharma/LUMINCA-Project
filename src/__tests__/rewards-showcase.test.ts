import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  ACHIEVEMENT_DEFINITIONS,
  getBadgeGallery,
} from '../lib/rewards.ts';
import { INITIAL_REWARDS_STATE } from '../lib/storage.ts';

test('Overall Rewards Showcase isolates surface without WebGL backdrop capture bleed', () => {
  const carouselSrc = fs.readFileSync(
    path.resolve('src/components/rewards/RewardsCarousel.tsx'),
    'utf8',
  );
  const rewardsViewSrc = fs.readFileSync(
    path.resolve('src/components/views/RewardsView.tsx'),
    'utf8',
  );

  // Outer card must NOT wrap the full showcase inside SoapBubbleSurface (which captures underlying/adjacent text via html-to-image)
  assert.ok(!carouselSrc.includes('<SoapBubbleSurface'));
  assert.ok(carouselSrc.includes('data-rewards-showcase="isolated"'));
  assert.ok(carouselSrc.includes('relative z-[1] isolate box-border'));
  assert.ok(carouselSrc.includes('w-full max-w-full min-w-0'));
  assert.ok(carouselSrc.includes('overflow-hidden'));
  assert.ok(carouselSrc.includes('bg-card'));

  // Header + description sit in dedicated normal-flow <header> separated from clipped viewport
  assert.ok(carouselSrc.includes('<header'));
  assert.ok(carouselSrc.includes('Overall Rewards Showcase'));
  assert.ok(
    carouselSrc.includes(
      'Swipe, drag, or step through all {badges.length} LUMINCA milestones',
    ),
  );

  // 3-layer carousel structure: outer section -> clipped viewport -> scrollable track
  assert.ok(carouselSrc.includes('data-rewards-viewport="clipped"'));
  assert.ok(carouselSrc.includes('aria-label="Rewards carousel"'));
  assert.ok(carouselSrc.includes('overflow-x-auto'));

  // Milestone cards stay solid-backed, contained, and sized cleanly across breakpoints
  assert.ok(carouselSrc.includes('bg-[var(--surface-secondary)]'));
  assert.ok(carouselSrc.includes('w-[88%]'));
  assert.ok(carouselSrc.includes('sm:w-[calc((100%-0.75rem)/2)]'));
  assert.ok(carouselSrc.includes('lg:w-[calc((100%-1.5rem)/3)]'));

  // Outer RewardsView wrapper protects flex/grid parents from horizontal overflow
  assert.ok(rewardsViewSrc.includes('className="min-w-0 max-w-full space-y-6"'));
});

test('Overall Rewards Showcase retains all 17 milestones starting with First Steps, The Finisher, Focus Achiever', () => {
  assert.equal(ACHIEVEMENT_DEFINITIONS.length, 17);
  const gallery = getBadgeGallery(INITIAL_REWARDS_STATE, {
    subjects: [],
    tasks: [],
    sessions: [],
    todayIso: '2026-12-08',
  });
  assert.equal(gallery.length, 17);
  assert.deepEqual(
    gallery.slice(0, 3).map((b) => b.name),
    ['First Steps', 'The Finisher', 'Focus Achiever'],
  );
});
