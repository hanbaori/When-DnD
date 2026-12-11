#!/usr/bin/env node
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { spawnSync } = require('child_process');

const PROJECT = 'when-dnd';
const ENV = path.join(__dirname, '.env');
const WORDS = ['kobold', 'goblin', 'dragon', 'owlbear', 'mimic', 'beholder', 'lich', 'tarrasque', 'gnoll', 'wyvern'];

const hash = code => crypto.createHash('sha256').update('when-dnd:' + code).digest('hex');
const randomCode = () => {
  const w = () => WORDS[crypto.randomInt(WORDS.length)];
  return w() + '-' + crypto.randomInt(1000, 10000) + '-' + w();
};

function firebase(args) {
  const r = spawnSync('firebase', [...args, '--project', PROJECT], { shell: true, encoding: 'utf8' });
  if (r.status !== 0) {
    throw new Error('firebase ' + args.join(' ') + ' не вдалося:\n' + (r.stderr || r.stdout));
  }
  return r.stdout;
}
const get = p => JSON.parse(firebase(['database:get', p]) || 'null');

function main() {
  const arg = process.argv.slice(2).join(' ').trim().toLowerCase();
  const code = arg || randomCode();
  if (code.length < 6) throw new Error('Код закороткий: треба щонайменше 6 символів.');

  const oldRoom = get('/config/room');
  const newRoom = hash(code);
  if (oldRoom === newRoom) {
    console.log('Цей код уже діє, нічого не змінено.');
    return;
  }

  const data = oldRoom ? get('/rooms/' + oldRoom) : null;
  const people = data && data.people ? Object.keys(data.people).length : 0;

  const update = { ['rooms/' + newRoom]: data, 'config/room': newRoom };
  if (oldRoom) update['rooms/' + oldRoom] = null;
  const tmp = path.join(os.tmpdir(), 'when-dnd-code-' + process.pid + '.json');
  fs.writeFileSync(tmp, JSON.stringify(update));
  try {
    firebase(['database:update', '/', '"' + tmp + '"', '--force']);
  } finally {
    fs.unlinkSync(tmp);
  }

  if (get('/config/room') !== newRoom) throw new Error('Не вдалося перевірити новий код у базі.');

  let env = fs.existsSync(ENV) ? fs.readFileSync(ENV, 'utf8') : '';
  env = /^INVITE_CODE=.*$/m.test(env) ? env.replace(/^INVITE_CODE=.*$/m, 'INVITE_CODE=' + code) : env + 'INVITE_CODE=' + code + '\n';
  fs.writeFileSync(ENV, env);

  console.log('Готово. Новий код: ' + code);
  console.log('Перенесено людей: ' + people + '. Старий код більше не працює.');
  console.log('Код також записано в .env. Розішли його друзям.');
}

try {
  main();
} catch (e) {
  console.error('Помилка: ' + e.message);
  process.exit(1);
}
