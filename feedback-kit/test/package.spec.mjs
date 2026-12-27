// 別的專案用 npm 從 GitHub 安裝時拿到的內容：package.json 的 files 漏列一個檔，對方 import 就會壞。
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));

test('打包後安裝，三支入口都引用得到，測試檔不會帶過去', () => {
  const dir = mkdtempSync(join(tmpdir(), 'fbk-pkg-'));
  try {
    const run = (cmd, args, cwd) => execFileSync(cmd, args, { cwd, encoding: 'utf8' });
    const [pack] = JSON.parse(run('npm', ['pack', '--json', '--pack-destination', dir], ROOT));
    assert.deepEqual(pack.files.filter((f) => /(^|\/)test\//.test(f.path)), []);

    writeFileSync(join(dir, 'package.json'), '{"private":true,"type":"module"}');
    run('npm', ['install', '--offline', '--no-audit', '--no-fund', `./${pack.filename}`], dir);
    writeFileSync(join(dir, 'main.js'), `
      import { initFeedbackKit } from 'prototype-comments/feedback-kit/src/feedback-kit.js';
      import { initReleaseNotes } from 'prototype-comments/feedback-kit/src/release-notes.js';
      import { initElementMarkup } from 'prototype-comments/src/user-feedback-markup.js';
      console.log([initFeedbackKit, initReleaseNotes, initElementMarkup].map((f) => typeof f).join());`);
    assert.equal(run('node', ['main.js'], dir).trim(), 'function,function,function');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
