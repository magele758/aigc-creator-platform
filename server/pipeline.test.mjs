import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const dir = mkdtempSync(join(tmpdir(), 'studio-pipeline-'));
process.env.STUDIO_DATA_DIR = dir;
const db = await import('./store.mjs');
const pipeline = await import('./pipeline.mjs');
process.on('exit', () => {
  db.db.close();
  rmSync(dir, { recursive: true, force: true });
});

const calls = [];
pipeline.runtime.generateMedia = async (j, req) => {
  calls.push({ kind: req.kind, shotId: req.shotId });
  const id = `${req.kind}-${req.shotId}`;
  db.mutateProject(j.projectId, (p) => {
    if (!p.assets.some((a) => a.id === id))
      p.assets.push({
        id,
        kind: req.kind === 'video' ? 'video' : 'image',
        title: id,
        file: `${id}.${req.kind === 'video' ? 'mp4' : 'png'}`,
        ...(req.kind === 'video' ? { duration: 2 } : { width: 64, height: 48 }),
      });
    const shot = p.chapters.flatMap((c) => c.shots).find((s) => s.id === req.shotId);
    if (shot) shot[req.kind === 'video' ? 'video' : 'image'] = id;
  });
  return { id, metrics: { elapsedSeconds: 0 }, duration: req.kind === 'video' ? 2 : undefined };
};
pipeline.runtime.exportSequence = async () => ({ id: 'delivery', role: 'delivery' });

function ctlFor(ids) {
  return {
    emit() {},
    async command(_key, spec) {
      return spec.validate({ orderedShotIds: ids });
    },
  };
}
function projectWith(shots, request = {}) {
  calls.length = 0;
  const p = db.createProject({ name: '片', brief: '两镜' });
  db.mutateProject(p.id, (x) => {
    for (const [i, file] of ['a.png', 'b.png', 'c.png'].entries())
      x.assets.push({ id: 'img-' + i, kind: 'image', title: file, file, width: 64, height: 48 });
  });
  db.patchProject(p.id, {
    outline: [{ id: 'o', title: '章', beat: '拍' }],
    chapters: [
      {
        id: 'c',
        title: '章',
        text: '正文',
        outlineId: 'o',
        shots: shots.map((s, i) => ({
          id: s.id,
          title: s.title || s.id,
          prompt: 'p',
          imagePrompt: 'ip',
          videoPrompt: 'vp',
          image: 'img-' + i,
          ...(s.renderMode ? { renderMode: s.renderMode } : {}),
        })),
      },
    ],
  });
  const { j } = db.addJob({ kind: 'agent', projectId: p.id, prompt: '制作', ...request });
  return { p, j };
}

test('静帧不调用视频模型，仅 video 镜头调用，超出上限直接拒绝', async () => {
  const still = projectWith([{ id: 's1' }, { id: 's2' }]);
  await pipeline.produce(db.job(still.j.id), ctlFor(['s1', 's2']));
  assert.equal(calls.filter((c) => c.kind === 'video').length, 0);
  assert.equal(calls.filter((c) => c.kind === 'image').length, 0);
  const stillSeq = db.project(still.p.id).sequence;
  assert.deepEqual(
    stillSeq.map((c) => c.assetId),
    ['img-0', 'img-1'],
  );
  assert.deepEqual(
    stillSeq.map((c) => c.duration),
    [2.5, 2.5],
  );

  const one = projectWith([{ id: 's1', renderMode: 'video' }, { id: 's2' }], { stillDuration: 3.25 });
  await pipeline.produce(db.job(one.j.id), ctlFor(['s1', 's2']));
  assert.deepEqual(
    calls.filter((c) => c.kind === 'video').map((c) => c.shotId),
    ['s1'],
  );
  const mixed = db.project(one.p.id).sequence;
  assert.equal(mixed.find((c) => c.shotId === 's1').assetId, 'video-s1');
  assert.equal(mixed.find((c) => c.shotId === 's2').assetId, 'img-1');
  assert.equal(mixed.find((c) => c.shotId === 's2').duration, 3.25);

  const over = projectWith([
    { id: 's1', renderMode: 'video' },
    { id: 's2', renderMode: 'video' },
    { id: 's3', renderMode: 'video' },
  ]);
  await assert.rejects(() => pipeline.produce(db.job(over.j.id), ctlFor(['s1', 's2', 's3'])), /视频镜头/);
  assert.equal(calls.filter((c) => c.kind === 'video').length, 0);
  assert.equal(db.project(over.p.id).sequence.length, 0);

  const capped = projectWith(
    [
      { id: 's1', renderMode: 'video' },
      { id: 's2', renderMode: 'video' },
    ],
    { maxVideoShots: 1 },
  );
  await assert.rejects(() => pipeline.produce(db.job(capped.j.id), ctlFor(['s1', 's2'])), /不能超过 1 个/);
  assert.equal(calls.filter((c) => c.kind === 'video').length, 0);
});
