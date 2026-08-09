import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(scriptDir, '..');
const pagesRoot = path.join(root, 'src', 'pages');

const routes = {
  home: 'index.html',
  quality: 'why/index.html',
  catalog: 'catalog/index.html',
  service: 'service/index.html',
  about: 'about/index.html',
  download: 'download/index.html',
  careers: 'vacancies/index.html',
  contact: 'contact/index.html',
  privacy: 'privacy/index.html'
};

function hrefFrom(filePath, target) {
  const relative = path.relative(path.dirname(filePath), path.join(pagesRoot, target));
  return relative.split(path.sep).join('/');
}

function pageKey(filePath) {
  const relative = path.relative(pagesRoot, filePath).split(path.sep).join('/');
  if (relative === 'index.html') return 'home';
  if (relative.startsWith('why/')) return 'quality';
  if (relative.startsWith('catalog/')) return 'catalog';
  if (relative.startsWith('service/')) return 'service';
  if (relative.startsWith('about/')) return 'about';
  if (relative.startsWith('download/')) return 'download';
  if (relative.startsWith('vacancies/')) return 'careers';
  if (relative.startsWith('contact/')) return 'contact';
  if (relative.startsWith('privacy/')) return 'privacy';
  return '';
}

function activeClass(current, key) {
  return current === key ? ' active' : '';
}

function standardizeNavigation(html, filePath) {
  const current = pageKey(filePath);
  const link = (key) => hrefFrom(filePath, routes[key]);
  const header = `
  <ul class="header-menu-list d-flex justify-content-center">
    <li class="header-menu-item"><a href="${link('quality')}" class="header-menu-link${activeClass(current, 'quality')}">质量与服务</a></li>
    <li class="header-menu-item"><a href="${link('catalog')}" class="header-menu-link${activeClass(current, 'catalog')}">产品展示</a></li>
    <li class="header-menu-item"><a href="${link('service')}" class="header-menu-link${activeClass(current, 'service')}">服务承诺</a></li>
    <li class="header-menu-item"><a href="${link('about')}" class="header-menu-link${activeClass(current, 'about')}">关于我们</a></li>
    <li class="header-menu-item"><a href="${link('download')}" class="header-menu-link${activeClass(current, 'download')}">资料下载</a></li>
    <li class="header-menu-item"><a href="${link('contact')}" class="header-menu-link${activeClass(current, 'contact')}">联系我们</a></li>
  </ul>`;
  const footer = `
  <ul class="footer-menu-nav d-flex flex-column row-gap-3">
    <li class="footer-menu-nav-item"><a href="${link('quality')}" class="footer-menu-nav-link">质量与服务</a></li>
    <li class="footer-menu-nav-item"><a href="${link('catalog')}" class="footer-menu-nav-link">产品展示</a></li>
    <li class="footer-menu-nav-item"><a href="${link('service')}" class="footer-menu-nav-link">服务承诺</a></li>
    <li class="footer-menu-nav-item"><a href="${link('about')}" class="footer-menu-nav-link">关于我们</a></li>
    <li class="footer-menu-nav-item"><a href="${link('download')}" class="footer-menu-nav-link">资料下载</a></li>
    <li class="footer-menu-nav-item"><a href="${link('careers')}" class="footer-menu-nav-link">加入我们</a></li>
    <li class="footer-menu-nav-item"><a href="${link('contact')}" class="footer-menu-nav-link">联系我们</a></li>
  </ul>`;
  const mobile = `
  <ul class="mobile-menu-nav d-flex flex-column row-gap-3">
    <li class="mobile-menu-nav-item"><a href="${link('home')}" class="mobile-menu-nav-link${activeClass(current, 'home')}">首页</a></li>
    <li class="mobile-menu-nav-item"><a href="${link('quality')}" class="mobile-menu-nav-link${activeClass(current, 'quality')}">质量与服务</a></li>
    <li class="mobile-menu-nav-item"><a href="${link('catalog')}" class="mobile-menu-nav-link${activeClass(current, 'catalog')}">产品展示</a></li>
    <li class="mobile-menu-nav-item"><a href="${link('service')}" class="mobile-menu-nav-link${activeClass(current, 'service')}">服务承诺</a></li>
    <li class="mobile-menu-nav-item"><a href="${link('about')}" class="mobile-menu-nav-link${activeClass(current, 'about')}">关于我们</a></li>
    <li class="mobile-menu-nav-item"><a href="${link('download')}" class="mobile-menu-nav-link${activeClass(current, 'download')}">资料下载</a></li>
    <li class="mobile-menu-nav-item"><a href="${link('careers')}" class="mobile-menu-nav-link${activeClass(current, 'careers')}">加入我们</a></li>
    <li class="mobile-menu-nav-item"><a href="${link('contact')}" class="mobile-menu-nav-link${activeClass(current, 'contact')}">联系我们</a></li>
  </ul>`;

  return html
    .replace(/<ul class="header-menu-list d-flex justify-content-center">[\s\S]*?<\/ul>/, header)
    .replace(/<ul class="footer-menu-nav d-flex flex-column row-gap-3">[\s\S]*?<\/ul>/, footer)
    .replace(/<ul class="mobile-menu-nav d-flex flex-column row-gap-3">[\s\S]*?<\/ul>/, mobile);
}

function replaceLegacyIdentity(html) {
  return html
    .replaceAll('tel:+74954101530', 'tel:+8657786913387')
    .replaceAll('+7 495 410 15 30', '0577-86913387')
    .replaceAll('mailto:zakaz@roke-fittings.ru', 'mailto:zhengtuo@ztovalve.com')
    .replaceAll('zakaz@roke-fittings.ru', 'zhengtuo@ztovalve.com')
    .replaceAll('BHS Rus 有限责任公司', '正拓阀门有限公司')
    .replaceAll('俄罗斯·莫斯科<br> 科学大道 8 号 1 栋', '浙江省温州市龙湾区<br> 永中街道度山路178号')
    .replaceAll('ROKE 标志', '正拓阀门标志')
    .replaceAll('ROKE 招聘', '正拓阀门招聘与人才发展');
}

const extraStyles = `
  <style>
    .zt-resource-grid { display: grid; gap: 16px; grid-template-columns: repeat(3, minmax(0, 1fr)); }
    .zt-resource-card { background: #fff; border: 1px solid rgba(60, 67, 72, .14); display: flex; flex-direction: column; min-height: 260px; padding: 24px; }
    .zt-resource-card small { color: #596168; font-size: 13px; letter-spacing: .08em; text-transform: uppercase; }
    .zt-resource-card h2, .zt-resource-card h3 { color: #20262a; font-size: 25px; line-height: 1.15; margin: 18px 0 12px; }
    .zt-resource-card p { color: #596168; line-height: 1.75; margin: 0 0 24px; }
    .zt-resource-card .btn { margin-top: auto; width: fit-content; }
    .zt-policy-list { display: grid; gap: 16px; grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .zt-policy-item { background: #fff; border-top: 3px solid #c9152c; padding: 24px; }
    .zt-policy-item h2, .zt-policy-item h3 { color: #20262a; font-size: 23px; margin: 0 0 12px; }
    .zt-policy-item p, .zt-policy-item li { color: #596168; line-height: 1.8; }
    .zt-policy-item ul { margin: 0; padding-left: 20px; }
    .zt-career-steps { counter-reset: career-step; display: grid; gap: 16px; grid-template-columns: repeat(3, minmax(0, 1fr)); }
    .zt-career-step { background: #fff; padding: 24px; }
    .zt-career-step::before { color: #c9152c; content: "0" counter(career-step); counter-increment: career-step; display: block; font-size: 14px; font-weight: 700; margin-bottom: 28px; }
    .zt-career-step b { color: #20262a; display: block; font-size: 22px; margin-bottom: 12px; }
    .zt-career-step span { color: #596168; line-height: 1.75; }
    @media (max-width: 991.98px) {
      .zt-resource-grid, .zt-career-steps { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    }
    @media (max-width: 767.98px) {
      .zt-resource-grid, .zt-policy-list, .zt-career-steps { grid-template-columns: 1fr; }
      .zt-resource-card { min-height: 0; }
    }
  </style>`;

function downloadMain() {
  const resources = [
    ['产品综合画册', '2023 PRODUCT CATALOG', '正拓阀门产品系列、应用方向和选型资料的综合入口。', 'ztovalve-product-catalog-2023.pdf'],
    ['真空阀门系列', '2025 VACUUM VALVES', '真空工况相关阀门产品画册，适合项目初步选型与资料沟通。', 'ztovalve-vacuum-valves-2025.pdf'],
    ['美日标固定球阀', '10K / 150LB', '固定式球阀产品技术页，包含主要规格和结构信息。', 'ztovalve-fixed-ball-valve-10k-150lb.pdf'],
    ['美日标法兰球阀', '10K / 150LB', '法兰球阀产品技术页，用于确认标准、口径和压力等级。', 'ztovalve-flange-ball-valve-10k-150lb.pdf'],
    ['高平台对夹球阀', 'PN16', '高平台对夹球阀技术页，适合自动化装置和紧凑安装场景沟通。', 'ztovalve-high-platform-ball-valve-pn16.pdf'],
    ['旋启式螺纹止回阀', 'THREADED CHECK VALVE', '螺纹止回阀产品技术页，用于确认连接和基本结构。', 'ztovalve-threaded-check-valve.pdf'],
    ['法兰尺寸参考', 'DIMENSION REFERENCE', '常用法兰尺寸参考资料；项目设计与采购仍应以订单确认文件为准。', 'ztovalve-flange-dimensions.pdf']
  ];
  const cards = resources.map(([title, meta, copy, file]) => `
          <article class="zt-resource-card">
            <small>${meta}</small>
            <h2>${title}</h2>
            <p>${copy}</p>
            <a class="btn btn-brand btn-brand-red" href="/ztovalue/assets/downloads/${file}" target="_blank" rel="noopener">查看 PDF</a>
          </article>`).join('');
  return `
  <main role="main" class="main flex-grow-1 d-flex flex-column main-inner">
    <section class="zt-about-hero">
      <div class="container-fluid">
        <div class="row align-items-center gy-5">
          <div class="col-12 col-lg-6">
            <div class="zt-kicker mb-4">Technical Library</div>
            <h1 class="zt-about-title">资料<br />与型录</h1>
            <p class="zt-copy mt-4">集中提供正拓产品画册、球阀技术页和尺寸参考。下载资料用于前期沟通，最终型号、材质、压力等级、测试与交付要求以订单确认文件为准。</p>
          </div>
          <div class="col-12 col-lg-6"><div class="zt-hero-image"><img src="/ztovalue/assets/upload/ztovalve/factory-valve-inspection-2024.webp" alt="正拓阀门产品检验与技术资料" /></div></div>
        </div>
      </div>
    </section>
    <section class="section-offset">
      <div class="container-fluid">
        <div class="row mb-5"><div class="col-12 col-lg-8"><h2 class="zt-section-title">产品资料 <span>下载</span></h2><p class="zt-copy mt-4">资料来自正拓本地企业档案，并使用适合网页交付的文件名重新整理。</p></div></div>
        <div class="zt-resource-grid">${cards}</div>
      </div>
    </section>
    <section class="section-offset zt-dark-band py-5">
      <div class="container-fluid">
        <div class="row gy-4 align-items-center">
          <div class="col-12 col-lg-6"><h2 class="zt-section-title">需要项目级 <span>资料包？</span></h2></div>
          <div class="col-12 col-lg-6"><p class="zt-copy">请提供产品名称、标准、口径、压力等级、材质、介质和温度。正拓可据此协助确认图纸、测试、证书和报价资料边界。</p><a class="btn btn-brand btn-brand-red mt-4" href="mailto:zhengtuo@ztovalve.com?subject=%E6%AD%A3%E6%8B%93%E9%98%80%E9%97%A8%E9%A1%B9%E7%9B%AE%E8%B5%84%E6%96%99%E7%94%B3%E8%AF%B7">申请项目资料</a></div>
        </div>
      </div>
    </section>
    <section class="section-offset section-prefooter pb-5"><div class="container-fluid"><div class="d-flex justify-content-center"><div class="zt-footer-logo">ZTOVALVE<span>正拓阀门有限公司</span></div></div></div></section>
  </main>`;
}

function privacyMain() {
  return `
  <main role="main" class="main flex-grow-1 d-flex flex-column main-inner">
    <section class="zt-about-hero">
      <div class="container-fluid">
        <div class="row align-items-center gy-5">
          <div class="col-12 col-lg-7">
            <div class="zt-kicker mb-4">Privacy Notice</div>
            <h1 class="zt-about-title">隐私<br />说明</h1>
            <p class="zt-copy mt-4">本页面说明正拓静态网站如何处理访问、电话、邮件和询价相关信息。当前静态版本不会在站内保存或提交表单数据。</p>
          </div>
          <div class="col-12 col-lg-5"><div class="zt-proof-card"><b>更新时间</b><span>2026 年 8 月 9 日</span></div></div>
        </div>
      </div>
    </section>
    <section class="section-offset">
      <div class="container-fluid">
        <div class="zt-policy-list">
          <article class="zt-policy-item"><h2>网站访问</h2><p>本项目为静态展示网站，不设置用户账户，也不在浏览器本地建立客户档案。托管服务商可能为安全和运行目的处理标准访问日志。</p></article>
          <article class="zt-policy-item"><h2>电话与邮件</h2><p>点击电话或邮件链接会调用您的设备应用。只有在您主动拨打电话或发送邮件后，相关信息才会进入双方沟通流程。</p></article>
          <article class="zt-policy-item"><h2>询价信息</h2><p>建议仅提供完成选型和报价所需的信息，例如姓名、公司、联系方式、产品规格、数量和工况。请勿发送与业务无关的敏感个人信息。</p></article>
          <article class="zt-policy-item"><h2>资料与附件</h2><p>静态网站不接收附件上传。需要发送图纸、清单或项目文件时，请使用公司邮箱，并在发送前确认文件不含不必要的个人或保密信息。</p></article>
          <article class="zt-policy-item"><h2>使用目的</h2><ul><li>回复产品、资料和报价请求</li><li>确认型号、标准、材质和交付要求</li><li>处理售前、售中和售后沟通</li></ul></article>
          <article class="zt-policy-item"><h2>联系与更正</h2><p>如需查询、更正或停止后续业务联系，请发送邮件至 <a href="mailto:zhengtuo@ztovalve.com">zhengtuo@ztovalve.com</a>，并说明相关沟通信息。</p></article>
        </div>
      </div>
    </section>
    <section class="section-offset zt-dark-band py-5"><div class="container-fluid"><div class="row gy-4 align-items-center"><div class="col-12 col-lg-7"><h2 class="zt-section-title">用最少信息 <span>完成有效询价</span></h2><p class="zt-copy mt-4">产品名称、标准、口径、材质、数量、介质和温度通常足以启动技术沟通。</p></div><div class="col-12 col-lg-5 text-lg-end"><a class="btn btn-brand btn-brand-red" href="${hrefFrom(path.join(pagesRoot, routes.privacy), routes.contact)}">查看联系方式</a></div></div></div></section>
    <section class="section-offset section-prefooter pb-5"><div class="container-fluid"><div class="d-flex justify-content-center"><div class="zt-footer-logo">ZTOVALVE<span>正拓阀门有限公司</span></div></div></div></section>
  </main>`;
}

function careersMain() {
  return `
  <main role="main" class="main flex-grow-1 d-flex flex-column main-inner">
    <section class="zt-about-hero">
      <div class="container-fluid">
        <div class="row align-items-center gy-5">
          <div class="col-12 col-lg-6">
            <div class="zt-kicker mb-4">Careers at ZTOVALVE</div>
            <h1 class="zt-about-title">加入<br />正拓</h1>
            <p class="zt-copy mt-4">正拓围绕阀门研发、加工、装配、检测、销售与客户服务开展工作。开放岗位会随生产与市场计划调整，申请前请通过电话或邮件确认。</p>
          </div>
          <div class="col-12 col-lg-6"><div class="zt-hero-image"><img src="/ztovalue/assets/upload/ztovalve/factory-valve-assembly-2024.webp" alt="正拓阀门生产与装配团队工作场景" /></div></div>
        </div>
      </div>
    </section>
    <section class="section-offset">
      <div class="container-fluid">
        <div class="row mb-5"><div class="col-12 col-lg-8"><h2 class="zt-section-title">人才方向 <span>与工作场景</span></h2><p class="zt-copy mt-4">以下是长期关注的人才方向，并不代表所有岗位当前均在招聘。</p></div></div>
        <div class="zt-resource-grid">
          <article class="zt-resource-card"><small>Engineering</small><h2>技术与产品</h2><p>机械设计、阀门选型、图纸与技术资料、产品改进及非标项目沟通。</p><a class="btn btn-brand btn-brand-white" href="mailto:zhengtuo@ztovalve.com?subject=%E6%AD%A3%E6%8B%93%E9%98%80%E9%97%A8%E6%8A%80%E6%9C%AF%E5%B2%97%E4%BD%8D%E5%92%A8%E8%AF%A2">咨询岗位</a></article>
          <article class="zt-resource-card"><small>Manufacturing</small><h2>制造与质量</h2><p>数控加工、装配、试压、检验、质量管理及生产现场相关岗位。</p><a class="btn btn-brand btn-brand-white" href="mailto:zhengtuo@ztovalve.com?subject=%E6%AD%A3%E6%8B%93%E9%98%80%E9%97%A8%E5%88%B6%E9%80%A0%E5%B2%97%E4%BD%8D%E5%92%A8%E8%AF%A2">咨询岗位</a></article>
          <article class="zt-resource-card"><small>Commercial</small><h2>销售与服务</h2><p>国内外销售、客户沟通、订单协同、资料支持和售后服务相关岗位。</p><a class="btn btn-brand btn-brand-white" href="mailto:zhengtuo@ztovalve.com?subject=%E6%AD%A3%E6%8B%93%E9%98%80%E9%97%A8%E9%94%80%E5%94%AE%E5%B2%97%E4%BD%8D%E5%92%A8%E8%AF%A2">咨询岗位</a></article>
        </div>
      </div>
    </section>
    <section class="section-offset bg-medium-gray-primary">
      <div class="container-fluid">
        <div class="row mb-5"><div class="col-12 col-lg-8"><h2 class="zt-section-title">应聘 <span>流程</span></h2></div></div>
        <div class="zt-career-steps"><div class="zt-career-step"><b>确认岗位</b><span>通过电话或邮件确认当前岗位、工作地点和基本要求。</span></div><div class="zt-career-step"><b>发送资料</b><span>邮件主题注明应聘方向，并附简历、联系方式和相关经历。</span></div><div class="zt-career-step"><b>沟通安排</b><span>公司根据岗位计划与资料匹配情况安排后续沟通。</span></div></div>
      </div>
    </section>
    <section class="section-offset zt-dark-band py-5"><div class="container-fluid"><div class="row gy-4 align-items-center"><div class="col-12 col-lg-7"><h2 class="zt-section-title">与制造现场 <span>一起成长</span></h2><p class="zt-copy mt-4">发送简历前，可先拨打 0577-86913387 确认当前需求。</p></div><div class="col-12 col-lg-5 text-lg-end"><a class="btn btn-brand btn-brand-red" href="mailto:zhengtuo@ztovalve.com?subject=%E6%AD%A3%E6%8B%93%E9%98%80%E9%97%A8%E5%BA%94%E8%81%98%E5%92%A8%E8%AF%A2">发送应聘邮件</a></div></div></div></section>
    <section class="section-offset section-prefooter pb-5"><div class="container-fluid"><div class="d-flex justify-content-center"><div class="zt-footer-logo">ZTOVALVE<span>正拓阀门有限公司</span></div></div></div></section>
  </main>`;
}

function buildFromAbout({ route, title, description, pageClass, main }) {
  const target = path.join(pagesRoot, route);
  let html = fs.readFileSync(path.join(pagesRoot, routes.about), 'utf8');
  html = html
    .replace(/<html([^>]*?)class="[^"]*"/, `<html$1class="${pageClass}"`)
    .replace(/<title>[\s\S]*?<\/title>/, `<title>${title}</title>`)
    .replace('</head>', `  <meta name="description" content="${description}" />\n${extraStyles}\n</head>`)
    .replace(/<main role="main"[\s\S]*?<\/main>/, main);
  html = standardizeNavigation(replaceLegacyIdentity(html), target);
  html = html.replace(/[ \t]+$/gm, '');
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, html, 'utf8');
}

buildFromAbout({
  route: routes.download,
  title: '正拓阀门｜产品画册与技术资料下载',
  description: '下载正拓阀门产品综合画册、真空阀门画册、固定球阀、法兰球阀及尺寸参考资料。',
  pageClass: 'page-download section-download',
  main: downloadMain()
});

buildFromAbout({
  route: routes.privacy,
  title: '正拓阀门｜隐私说明',
  description: '了解正拓阀门静态网站在访问、电话、邮件和询价沟通中的信息处理边界。',
  pageClass: 'page-privacy section-privacy',
  main: privacyMain()
});

buildFromAbout({
  route: routes.careers,
  title: '正拓阀门｜加入我们',
  description: '了解正拓阀门技术、制造、质量、销售与服务相关人才方向及应聘联系方法。',
  pageClass: 'page-vacancies section-vacancies',
  main: careersMain()
});

for (const filePath of fs.readdirSync(pagesRoot, { recursive: true })
  .filter((name) => name.endsWith('.html'))
  .map((name) => path.join(pagesRoot, name))) {
  let html = fs.readFileSync(filePath, 'utf8');
  html = standardizeNavigation(replaceLegacyIdentity(html), filePath);
  html = html.replace(/[ \t]+$/gm, '');
  fs.writeFileSync(filePath, html, 'utf8');
}

console.log('Localized navigation, identity, downloads, privacy, and careers pages.');
