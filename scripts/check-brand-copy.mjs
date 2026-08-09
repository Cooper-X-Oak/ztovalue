import fs from 'node:fs';
import path from 'node:path';

const roots = [path.resolve('src/pages')];
const files = [];

function walk(directory) {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const target = path.join(directory, entry.name);
    if (entry.isDirectory()) walk(target);
    else if (entry.isFile() && entry.name.endsWith('.html')) files.push(target);
  }
}

for (const root of roots) walk(root);
files.push(path.resolve('src/scripts/legacy/script81c6.js'));

const forbidden = [
  ['developer-page-voice', /(?:本|新)?页面(?:把|先|已经|用于|可继续|继续|重组)/g],
  ['delivery-stage-label', /\bP[0-4]\b|迁移样板|详情样板|Product Detail Sample/g],
  ['legacy-source-note', /旧站来源|旧站公开|旧页发布时间|旧图标注|旧图包含|旧站正文/g],
  ['implementation-process', /批量复用|正式上线前|后续可|后续继续|继续扩展|继续承接|入口闭环|字段露出/g],
  ['static-build-voice', /本项目为静态|静态展示网站|当前为静态产品展示|正拓静态网站|当前静态版本/g],
  ['ai-explainer-tone', /不是泛泛而谈|而不是空泛口号|用采购者能判断的线索呈现/g],
  ['internal-information-architecture', /采购字段|字段露出|按(?:阀型|连接)进入|公开产品(?:分类|条目)|产品详情样板/g],
];

const findings = [];
for (const file of files) {
  const source = fs.readFileSync(file, 'utf8');
  for (const [rule, pattern] of forbidden) {
    for (const match of source.matchAll(pattern)) {
      const line = source.slice(0, match.index).split(/\r?\n/).length;
      findings.push(`${path.relative(process.cwd(), file)}:${line} [${rule}] ${match[0]}`);
    }
  }
}

if (findings.length) {
  console.error('Brand-copy check failed. Public copy contains internal delivery or developer language:');
  for (const finding of findings) console.error(`- ${finding}`);
  process.exit(1);
}

console.log(`Brand-copy check passed across ${files.length} source files.`);
