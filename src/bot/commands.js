const fs = require('fs');
const { SlashCommandBuilder } = require('discord.js');
const { licenseKey, listLicenses, usersList, formatLicenses, formatUsers, setBanByName } = require('../routes/client');
const { ADMIN_IDS, UPDATE_INFO_PATH } = require('../config');
const { getLicense, getLicenseWithUser, createLicense, markLicenseUsed } = require('../services/licenses');
const { findUserByName, createUser, linkDiscordByName, unlinkDiscordByName } = require('../services/users');
const { log, warn, error } = require('../utils/logger');
const { toJstString } = require('../utils/fmt');

const userRegisterCmd = new SlashCommandBuilder()
  .setName('register')
  .setDescription('ユーザー登録（名前とライセンスを登録し、このDiscord IDをリンク）')
  .addStringOption(o => o.setName('name').setDescription('ユーザー名').setRequired(true))
  .addStringOption(o => o.setName('license').setDescription('ライセンスキー').setRequired(true));

const genlicenseCmd = new SlashCommandBuilder()
  .setName('genlicense')
  .setDescription('ライセンス生成(管理者)');

const licenselistCmd = new SlashCommandBuilder()
  .setName('licenselist')
  .setDescription('ライセンス一覧(管理者)')
  .addStringOption(o => o.setName('status').setDescription('all/unused/used/banned').setRequired(false));

const userlistCmd = new SlashCommandBuilder()
  .setName('userlist')
  .setDescription('ユーザー一覧(管理者)')
  .addIntegerOption(o => o.setName('limit').setDescription('最大件数').setRequired(false));

const hwidresetCmd = new SlashCommandBuilder()
  .setName('hwidreset')
  .setDescription('HWIDリセット(管理者)')
  .addStringOption(o => o.setName('name').setDescription('対象ユーザー名').setRequired(true));

const banCmd = new SlashCommandBuilder()
  .setName('ban')
  .setDescription('Ban(管理者、ユーザー名指定)')
  .addStringOption(o => o.setName('name').setDescription('対象ユーザー名').setRequired(true));

const unbanCmd = new SlashCommandBuilder()
  .setName('unban')
  .setDescription('Unban(管理者、ユーザー名指定)')
  .addStringOption(o => o.setName('name').setDescription('対象ユーザー名').setRequired(true));

const checklicenseCmd = new SlashCommandBuilder()
  .setName('checklicense')
  .setDescription('ライセンスの状態を確認 (管理者)')
  .addStringOption(o => o.setName('type').setDescription('検索方法').setRequired(true).addChoices({ name: 'key', value: 'key' }, { name: 'name', value: 'name' }))
  .addStringOption(o => o.setName('query').setDescription('ライセンスキー または ユーザー名').setRequired(true));

const setversionCmd = new SlashCommandBuilder()
  .setName('setversion')
  .setDescription('配信バージョンを更新（管理者）')
  .addStringOption(o => o.setName('version').setDescription('例: 0.3.4').setRequired(true));

const setloaderurlCmd = new SlashCommandBuilder()
  .setName('setloaderurl')
  .setDescription('ローダー配信URLを更新（管理者）')
  .addStringOption(o => o.setName('url').setDescription('http(s):// から始まるURL').setRequired(true));

const linkdiscordCmd = new SlashCommandBuilder()
  .setName('linkdiscord')
  .setDescription('Discord ID を手動リンク（管理者）')
  .addStringOption(o => o.setName('name').setDescription('ユーザー名').setRequired(true))
  .addStringOption(o => o.setName('discord_id').setDescription('Discord ID').setRequired(true));

const unlinkdiscordCmd = new SlashCommandBuilder()
  .setName('unlinkdiscord')
  .setDescription('Discord ID のリンク解除（管理者）')
  .addStringOption(o => o.setName('name').setDescription('ユーザー名').setRequired(true));

const commands = [
  userRegisterCmd, genlicenseCmd, licenselistCmd, userlistCmd,
  hwidresetCmd, banCmd, unbanCmd,
  checklicenseCmd, setversionCmd, setloaderurlCmd,
  linkdiscordCmd, unlinkdiscordCmd
];

function isAdmin(id) { return ADMIN_IDS.includes(id); }

let updateCache = { version: '', url: '', mtimeMs: 0 };
function readUpdateInfo() {
  try {
    const st = fs.statSync(UPDATE_INFO_PATH);
    if (st.mtimeMs === updateCache.mtimeMs) return updateCache;
    const txt = fs.readFileSync(UPDATE_INFO_PATH, 'utf8');
    const obj = JSON.parse(txt);
    updateCache = { ...obj, mtimeMs: st.mtimeMs };
    return updateCache;
  } catch {
    return { version: '', url: '', mtimeMs: 0 };
  }
}
function writeUpdateInfo(obj) {
  fs.writeFileSync(UPDATE_INFO_PATH, JSON.stringify({ version: obj.version || '', url: obj.url || '' }, null, 2));
  try {
    const st = fs.statSync(UPDATE_INFO_PATH);
    updateCache = { version: obj.version || '', url: obj.url || '', mtimeMs: st.mtimeMs };
  } catch {}
}

async function handleInteraction(i, db) {
  if (!i.isChatInputCommand()) return;

  if (i.commandName === 'register') {
    const name = i.options.getString('name', true).trim();
    const license = i.options.getString('license', true).trim();
    const lic = getLicense(license);
    if (!lic) return i.reply({ content: 'ライセンスが不正です', ephemeral: true });
    if (lic.used) return i.reply({ content: 'このライセンスは既に使用されています', ephemeral: true });
    if (lic.banned) return i.reply({ content: 'このライセンスは使用禁止です', ephemeral: true });
    const existed = findUserByName(name);
    if (existed) return i.reply({ content: 'この名前は既に使用されています', ephemeral: true });
    try {
      const user = createUser(name, lic.id, i.user.id);
      markLicenseUsed(lic.id);
      log(`register user=${name} discord=${i.user.id} license=${lic.key}`);
      return i.reply({ content: `登録OK: name=${name}\nDiscordと自動リンクしました`, ephemeral: true });
    } catch (e) {
      error(`register failed name=${name} err=${e.message}`);
      return i.reply({ content: '登録に失敗しました', ephemeral: true });
    }
  }

  if (i.commandName === 'genlicense') {
    if (!isAdmin(i.user.id)) return i.reply({ content: '権限がありません', ephemeral: true });
    const key = licenseKey();
    try { createLicense(key); log(`genlicense by=${i.user.id} key=${key}`); return i.reply({ content: `新しいライセンスキー\n${key}`, ephemeral: true }); }
    catch (e) { error(`genlicense failed by=${i.user.id} err=${e.message}`); return i.reply({ content: '生成に失敗しました', ephemeral: true }); }
  }

  if (i.commandName === 'licenselist') {
    if (!isAdmin(i.user.id)) return i.reply({ content: '権限がありません', ephemeral: true });
    const status = i.options.getString('status') || 'all';
    log(`licenselist by=${i.user.id} status=${status}`);
    return i.reply({ content: formatLicenses(listLicenses(status)), ephemeral: true });
  }

  if (i.commandName === 'userlist') {
    if (!isAdmin(i.user.id)) return i.reply({ content: '権限がありません', ephemeral: true });
    const limit = i.options.getInteger('limit') || 20;
    log(`userlist by=${i.user.id} limit=${limit}`);
    return i.reply({ content: formatUsers(usersList(limit)), ephemeral: true });
  }

  if (i.commandName === 'hwidreset') {
    if (!isAdmin(i.user.id)) return i.reply({ content: '権限がありません', ephemeral: true });
    const name = i.options.getString('name', true).trim();
    const u = findUserByName(name);
    if (!u) return i.reply({ content: 'ユーザーが見つかりません', ephemeral: true });
    const newHwid = `RESET-${Date.now()}`;
    db.prepare('UPDATE users SET hwid = ? WHERE id = ?').run(newHwid, u.id);
    log(`hwidreset by=${i.user.id} name=${name}`);
    return i.reply({ content: `HWIDをリセットしました name=${name}`, ephemeral: true });
  }

  if (i.commandName === 'ban' || i.commandName === 'unban') {
    if (!isAdmin(i.user.id)) return i.reply({ content: '権限がありません', ephemeral: true });
    const name = i.options.getString('name', true).trim();
    const u = setBanByName(name, i.commandName === 'ban');
    if (!u) return i.reply({ content: 'ユーザーが見つかりません', ephemeral: true });
    log(`${i.commandName} by=${i.user.id} name=${name}`);
    return i.reply({ content: `${i.commandName.toUpperCase()} 完了 name=${name}`, ephemeral: true });
  }

  if (i.commandName === 'checklicense') {
    if (!isAdmin(i.user.id)) return i.reply({ content: '権限がありません', ephemeral: true });
    const type = i.options.getString('type', true);
    const query = i.options.getString('query', true).trim();
    if (!query) return i.reply({ content: 'query を入力してください', ephemeral: true });
    try {
      if (type === 'key') {
        const row = getLicenseWithUser(query);
        if (!row) return i.reply({ content: '該当ライセンスは見つかりません', ephemeral: true });
        const licStatus = row.banned ? 'banned' : (row.used ? 'used' : 'unused');
        const lines = [
          'License',
          '-------',
          `ID        : ${row.id}`,
          `Key       : ${row.key}`,
          `Status    : ${licStatus}`,
          `Issued(JST): ${toJstString(row.issued_at)}`,
          `Used(JST) : ${row.used ? toJstString(row.used_at) : '-'}`,
          '',
          'Bound User',
          '----------',
          `User ID   : ${row.user_id ?? '-'}`,
          `Name      : ${row.user_name ?? '-'}`,
          `Discord   : ${row.discord_id ?? '-'}`,
          `HWID      : ${row.hwid ?? '-'}`,
          `Banned    : ${row.user_banned == null ? '-' : (row.user_banned ? 'true' : 'false')}`,
        ];
        log(`checklicense by=${i.user.id} type=key query=${query}`);
        return i.reply({ content: '```\n' + lines.join('\n').slice(0,1900) + '\n```', ephemeral: true });
      } else {
        const u = findUserByName(query);
        if (!u) return i.reply({ content: '該当ユーザーは見つかりません', ephemeral: true });
        let lic = null;
        if (u.license_id) {
          const r = getLicenseWithUser((() => {
            const row = db.prepare('SELECT key FROM licenses WHERE id = ?').get(u.license_id);
            return row ? row.key : '';
          })());
          lic = r || null;
        }
        const userLines = [
          'User',
          '----',
          `ID        : ${u.id}`,
          `Name      : ${u.name}`,
          `Discord   : ${u.discord_id || '-'}`,
          `HWID      : ${u.hwid || '-'}`,
          `Banned    : ${u.is_banned ? 'true' : 'false'}`,
          `Created(JST): ${toJstString(u.created_at)}`,
        ];
        const licLines = !lic ? ['','License','-------','License ID: -','Key       : -','Status    : -','Issued(JST): -','Used(JST) : -']
          : ['','License','-------',`License ID: ${lic.id}`,`Key       : ${lic.key}`,`Status    : ${lic.banned ? 'banned' : (lic.used ? 'used' : 'unused')}`,`Issued(JST): ${toJstString(lic.issued_at)}`,`Used(JST) : ${lic.used ? toJstString(lic.used_at) : '-'}`];
        log(`checklicense by=${i.user.id} type=name query=${query}`);
        return i.reply({ content: '```\n' + [...userLines, ...licLines].join('\n').slice(0,1900) + '\n```', ephemeral: true });
      }
    } catch (e) {
      error(`checklicense failed by=${i.user.id} err=${e.message}`);
      return i.reply({ content: '内部エラーが発生しました', ephemeral: true });
    }
  }

  if (i.commandName === 'setversion') {
    if (!isAdmin(i.user.id)) return i.reply({ content: '権限がありません', ephemeral: true });
    const version = i.options.getString('version', true).trim();
    if (!/^\d+(?:\.\d+){1,3}$/.test(version)) return i.reply({ content: 'version の形式が不正です（例: 0.3.4）', ephemeral: true });
    const info = readUpdateInfo();
    info.version = version;
    try { writeUpdateInfo(info); log(`setversion by=${i.user.id} version=${version}`); return i.reply({ content: `version.json を更新しました: version=${version}`, ephemeral: true }); }
    catch { error(`setversion write failed by=${i.user.id}`); return i.reply({ content: '書き込みに失敗しました', ephemeral: true }); }
  }

  if (i.commandName === 'setloaderurl') {
    if (!isAdmin(i.user.id)) return i.reply({ content: '権限がありません', ephemeral: true });
    const url = i.options.getString('url', true).trim();
    if (!/^https?:\/\/\S+$/i.test(url)) return i.reply({ content: 'URL の形式が不正です（http/https 必須）', ephemeral: true });
    const info = readUpdateInfo();
    info.url = url;
    try { writeUpdateInfo(info); log(`setloaderurl by=${i.user.id} url=${url}`); return i.reply({ content: `version.json を更新しました: url=${url}`, ephemeral: true }); }
    catch { error(`setloaderurl write failed by=${i.user.id}`); return i.reply({ content: '書き込みに失敗しました', ephemeral: true }); }
  }

  if (i.commandName === 'linkdiscord') {
    if (!isAdmin(i.user.id)) return i.reply({ content: '権限がありません', ephemeral: true });
    const name = i.options.getString('name', true).trim();
    const discordId = i.options.getString('discord_id', true).trim();
    const r = linkDiscordByName(name, discordId);
    if (!r) return i.reply({ content: 'ユーザーが見つかりません', ephemeral: true });
    log(`linkdiscord by=${i.user.id} name=${name} discord=${discordId}`);
    return i.reply({ content: `リンク完了 name=${name} discord=${discordId}`, ephemeral: true });
  }

  if (i.commandName === 'unlinkdiscord') {
    if (!isAdmin(i.user.id)) return i.reply({ content: '権限がありません', ephemeral: true });
    const name = i.options.getString('name', true).trim();
    const r = unlinkDiscordByName(name);
    if (!r) return i.reply({ content: 'ユーザーが見つかりません', ephemeral: true });
    log(`unlinkdiscord by=${i.user.id} name=${name}`);
    return i.reply({ content: `リンク解除 完了 name=${name}`, ephemeral: true });
  }
}

module.exports = { commands, handleInteraction };
