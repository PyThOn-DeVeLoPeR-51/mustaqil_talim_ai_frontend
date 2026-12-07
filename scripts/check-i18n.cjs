/* eslint-disable @typescript-eslint/no-require-imports -- This Node.js smoke test intentionally uses CommonJS imports. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const Module = require('node:module');
const root = path.join(__dirname, '..');
const file = path.join(root, 'src', 'i18n', 'translate.ts');
const compiled = ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true }}).outputText;
const mod = new Module(file, module); mod.filename = file; mod.paths = module.paths; mod._compile(compiled, file);
const { translate } = mod.exports;
const catalog = require('../src/i18n/messages.json');
assert.equal(translate('uz', 'Talabalar'), 'Talabalar');
assert.equal(translate('en', 'Talabalar'), 'Students');
assert.equal(translate('ru', 'Talabalar'), 'Студенты');
assert.equal(translate('en', 'Til'), 'Language');
assert.equal(translate('ru', 'Til'), 'Язык');
assert.equal(translate('en', 'Diagramma {0} formatda yuklandi.', 'PNG'), 'Chart downloaded in PNG format.');
assert.equal(translate('en', 'My original assignment text'), 'My original assignment text');
assert.equal(translate('ru', 42), 42);
for (const [key, value] of Object.entries(catalog)) { assert.ok(key && value.en.trim() && value.ru.trim(), key); }
console.log(`i18n: ${Object.keys(catalog).length} catalog entries; assertions passed`);

// Regression cases for the teacher/student screens reported in v2.1.
const regressionCases = [
  ['Faol', [], 'Active', 'Активен'],
  ['Nofaol', [], 'Inactive', 'Неактивен'],
  ['Bloklangan', [], 'Blocked', 'Заблокирован'],
  ['Bloklash', [], 'Block', 'Заблокировать'],
  ['Faollashtirish', [], 'Activate', 'Активировать'],
  ['Yuborgan', [], 'Submitted', 'Отправили'],
  ['Yubormagan', [], 'Not submitted', 'Не отправили'],
  ['Boshlanmagan', [], 'Not started', 'Не начато'],
  ['Boshlash', [], 'Start', 'Начать'],
  ['Faol: {0}', [18], 'Active: 18', 'Активные: 18'],
  ['Etalon: {0} • Ixtiyoriy: {1}', [1, 0], 'Reference: 1 • Independent: 0', 'Эталон: 1 • Самостоятельные: 0'],
  ['Kutilmoqda: {0} • Xatolik: {1}', [0, 0], 'Pending: 0 • Failed: 0', 'Ожидают: 0 • Ошибки: 0'],
  ['{0} faol, {1} bloklangan', [18, 0], 'Active: 18, blocked: 0', 'Активные: 18, заблокированные: 0'],
  ['Faol: {0} • Nofaol: {1}', [1, 0], 'Active: 1 • Inactive: 0', 'Активные: 1 • Неактивные: 0'],
  ['{0} ta biriktirilgan', [4], 'Assigned: 4', 'Назначено: 4'],
  ['{0}/{1} baholangan', [2, 2], 'Assessed: 2/2', 'Оценено: 2/2'],
  ['{0}-urinish', [1], 'Attempt 1', 'Попытка 1'],
  ['{0}-hafta', [2], 'Week 2', 'Неделя 2'],
  ['Tekshiruv oralig‘i: {0} soniya', [2], 'Check interval: 2 sec', 'Интервал проверки: 2 с'],
  ['Barcha talabalar', [], 'All students', 'Все студенты'],
  ['Boshlang‘ich', [], 'Initial', 'Начальный'],
  ['Yakuniy', [], 'Final', 'Итоговый'],
  ...[1, 2, 3, 4].map(n => [`${n}-hafta`, [], `Week ${n}`, `Неделя ${n}`]),
  ['{0}: jami {1} nafar talaba topildi. Ulardan {2} nafari kamida bitta baholangan natijaga ega.', ['All students',18,1], 'All students: 18 students found. Students with at least one assessed result: 1.', null],
  ['{0}: jami {1} nafar talaba topildi. Ulardan {2} nafari kamida bitta baholangan natijaga ega.', ['Все студенты',18,1], null, 'Все студенты: найдено студентов — 18. Хотя бы один оценённый результат имеют: 1.'],
];
for (const [key,args,en,ru] of regressionCases) {
  if (en !== null) assert.equal(translate('en',key,...args),en,key);
  if (ru !== null) assert.equal(translate('ru',key,...args),ru,key);
  assert.equal(translate('uz',key,...args),key.replace(/\{(\d+)\}/g,(_,i)=>String(args[Number(i)])),key);
}
const staticUi = [
  'Talabalarni backend bazasiga biriktiring, login/parol bering va ularning progressini kuzating.',
  'Topshiriqlar, biriktirilgan talabalar, AI urinishlar va natijalar bitta joyda.',
  'AI baholagan topshiriqlar, 1–2 urinish farqi, overlay va mezonlar jadvali.',
  'AI Mentor javoblari uchun PDF va DOCX o‘quv-metodik materiallarni boshqaring.',
  'Har bir topshiriq bo‘yicha maksimal 2 ta urinish. Chizma yuklangach AI avtomatik baholaydi.',
  'Assalomu alaykum! Men AI Mentorman. Shaxsiy rejangiz, vaqtni boshqarish yoki qiyin mavzular bo‘yicha savolingizni yozing.',
];
for (const key of staticUi) for (const locale of ['en','ru']) assert.notEqual(translate(locale,key),key,key);
// Verify every literal t() key across the UI, including newly added keys.
const normalize = value => value.replace(/[‘’ʻʼ`]/g,"'").replace(/\s+/g,' ').trim();
let literalCount=0;
function verifySource(dir) {
  for (const item of fs.readdirSync(dir,{withFileTypes:true})) {
    const filename=path.join(dir,item.name);
    if(item.isDirectory()) { verifySource(filename); continue; }
    if(!/\.tsx?$/.test(filename)) continue;
    const source=ts.createSourceFile(filename,fs.readFileSync(filename,'utf8'),ts.ScriptTarget.Latest,true);
    function visit(node) {
      if(ts.isCallExpression(node)&&ts.isIdentifier(node.expression)&&['t','translateCurrentLocale'].includes(node.expression.text)&&node.arguments.length&&ts.isStringLiteralLike(node.arguments[0])) {
        const key=normalize(node.arguments[0].text);
        assert.ok(Object.hasOwn(catalog,key),`Missing translation: ${filename}: ${key}`);
        literalCount++;
      }
      ts.forEachChild(node,visit);
    }
    visit(source);
  }
}
verifySource(path.join(root,'src'));
console.log(`i18n regression: ${regressionCases.length} cases, ${staticUi.length} static messages, ${literalCount} literal calls; passed`);
