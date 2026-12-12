#!/usr/bin/env node
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { spawnSync } = require('child_process');

const PROJECT = 'when-dnd';
const ENV = path.join(__dirname, '.env');
const WORDS = ['kobold', 'goblin', 'dragon', 'owlbear', 'mimic', 'beholder', 'lich', 'tarrasque', 'gnoll', 'wyvern',
  'orc', 'troll', 'ogre', 'hydra', 'griffon', 'basilisk', 'wraith', 'ghoul', 'zombie', 'vampire',
  'paladin', 'wizard', 'rogue', 'bard', 'druid', 'ranger', 'cleric', 'monk', 'warlock', 'sorcerer',
  'fighter', 'barbarian', 'dagger', 'longsword', 'crossbow', 'shield', 'potion', 'scroll', 'amulet', 'tavern',
  'dungeon', 'portal', 'goblet', 'lantern', 'torch', 'rune', 'crypt', 'tower', 'castle', 'forest',
  'swamp', 'cavern', 'fireball', 'initiative', 'critical', 'nat', 'saving', 'throw', 'spell', 'familiar',
  'golem', 'kraken', 'phoenix', 'unicorn'];

const hash = code => crypto.createHash('sha256').update('when-dnd:' + code).digest('hex');
const randomCode = () => {
  const w = () => WORDS[crypto.randomInt(WORDS.length)];
  return [w(), w(), w(), w(), crypto.randomInt(100, 1000)].join('-');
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
  if (code.length < 16) throw new Error('Код закороткий: треба щонайменше 16 символів, щоб його не можна було підібрати перебором. Запусти без аргументу, і скрипт придумає надійний код.');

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
