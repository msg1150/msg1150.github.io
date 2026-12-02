import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { renderDiagrams } from './diagrams.mjs';
import { icon } from './icons.mjs';
import { prose } from './prose.mjs';
import { renderTechnologies } from './technologies.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const cssVersion = createHash('sha256').update(await readFile(path.join(root, 'assets/site.css'))).digest('hex').slice(0, 10);
const jsVersion = createHash('sha256').update(await readFile(path.join(root, 'assets/site.js'))).digest('hex').slice(0, 10);
const profile = JSON.parse(await readFile(path.join(root, 'content/profile.json'), 'utf8'));
const projects = JSON.parse(await readFile(path.join(root, 'content/projects.json'), 'utf8')).filter(p => p.published);
const browserProjects = JSON.parse(await readFile(path.join(root, 'content/browser-projects.json'), 'utf8'));
const e = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const arrow = icon('external');
const ext = (url, label, cls = '') => {
  const github = url.startsWith('https://github.com/');
  const onlyIcon = label === 'GitHub';
  return `<a class="${cls}${onlyIcon ? ' icon-button' : ''}" href="${e(url)}" target="_blank" rel="noopener noreferrer"${onlyIcon ? ' aria-label="GitHub 프로필 (새 창)" title="GitHub 프로필"' : ''}>${github ? icon('github') : ''}${onlyIcon ? '' : e(label) + ' ' + arrow}<span class="sr-only"> (새 창)</span></a>`;
};
// Main Notion page icon, using the URL in content/profile.json.
const notionProfileLink = () => profile.notion ? `<a class="icon-button" href="${e(profile.notion)}" target="_blank" rel="noopener noreferrer" aria-label="Notion 메인 페이지 (새 창)" title="Notion 메인 페이지">${icon('notion')}<span class="sr-only"> (새 창)</span></a>` : '';
const projectUrl = p => `/projects/${p.slug}/`;
const asset = (p, f) => `/assets/${p.slug}/${f}`;
const tags = a => renderTechnologies(a);
const codeLinks = (p, links = []) => links.length ? `<div class="code-links">${links.map(l => ext(`${p.repository}/${l.directory ? `tree/${l.revision || p.codeRevision}/${l.directory}` : `blob/${l.revision || p.codeRevision}/${l.path}`}`, l.label)).join('')}</div>` : '';
const figure = (p, im) => `<figure><a href="${asset(p, im.file)}" class="image-link" data-lightbox aria-label="${e(im.alt)} - 이미지 크게 보기"><img src="${asset(p, im.file)}" alt="${e(im.alt)}"${im.width && im.height ? ` width="${im.width}" height="${im.height}"` : ""} loading="lazy" decoding="async"><span class="zoom-hint" aria-hidden="true">${icon("expand")}</span></a><figcaption>${e(im.caption)}</figcaption></figure>`;
const video = (p, v) => `<figure class="video-figure"><video controls playsinline${v.width && v.height ? ` width="${v.width}" height="${v.height}"` : ""} preload="none" poster="${asset(p, v.poster)}" aria-label="${e(v.caption)}"><source src="${asset(p, v.file)}" type="video/mp4">브라우저가 영상을 지원하지 않습니다. <a href="${asset(p, v.file)}">영상 다운로드</a></video><figcaption>${e(v.caption)} <a href="${asset(p, v.file)}" download>영상 다운로드 ${icon("download")}</a></figcaption></figure>`;
const flow = steps => steps?.length ? `<ol class="data-flow" aria-label="처리 흐름">${steps.map(step => `<li>${e(step)}</li>`).join('')}</ol>` : '';
const animationImage = (p, a) => {
  const c = a.crop || {};
  const visibleWidth = 1 - (c.left || 0) - (c.right || 0);
  const visibleHeight = 1 - (c.top || 0) - (c.bottom || 0);
  const ratio = a.width * visibleWidth / (a.height * visibleHeight);
  return `<div class="animation-viewport" style="--media-ratio:${ratio};--media-position-x:${(c.left || 0) + (c.right || 0) ? (c.left || 0) / ((c.left || 0) + (c.right || 0)) * 100 : 50}%;--media-position-y:${(c.top || 0) + (c.bottom || 0) ? (c.top || 0) / ((c.top || 0) + (c.bottom || 0)) * 100 : 50}%;--crop-width:${100 / visibleWidth}%;--crop-height:${100 / visibleHeight}%;--crop-left:${-(c.left || 0) / visibleWidth * 100}%;--crop-top:${-(c.top || 0) / visibleHeight * 100}%">${a.videoFile ? `<video controls playsinline preload="none" poster="${asset(p, a.poster)}" width="${a.width}" height="${a.height}" aria-label="${e(a.alt)}"><source src="${asset(p, a.videoFile)}" type="video/mp4"><a href="${asset(p, a.file)}">원본 GIF 보기</a></video>` : `<img src="${asset(p, a.poster)}" alt="${e(a.alt)}" width="${a.width}" height="${a.height}" loading="lazy" data-animation-image data-still="${asset(p, a.poster)}" data-motion="${asset(p, a.file)}">`}</div>`;
};
const animations = (p, items = []) => items.length ? `<div class="animation-gallery${items.length > 1 ? ' paired' : ''}">${items.map(a => `<figure class="animation-card" data-animation role="group" aria-label="${e(a.title)}"><h4>${e(a.title)}</h4>${animationImage(p, a)}<div class="animation-controls">${a.videoFile ? "" : `<button type="button" data-animation-toggle aria-pressed="false">GIF 재생</button>`}<a href="${asset(p, a.file)}" download>원본 GIF ${icon("download")}</a></div><figcaption>${e(a.caption)}</figcaption></figure>`).join('')}</div>` : '';
const splitContent = (copy, media, supportingDiagram = '') => `<div class="implementation-row${media ? ' has-media' : ''}${supportingDiagram ? ' has-supporting-diagram' : ''}"><div class="implementation-copy">${copy}</div>${media ? `<div class="implementation-media">${media}</div>` : ''}${supportingDiagram ? `<div class="implementation-support">${supportingDiagram}</div>` : ''}</div>`;
const mediaContent = (p, item) => `${item.evidenceTable ? `<figure class="measurement-figure">${scanTable(item.evidenceTable, true)}<figcaption>${e(item.evidenceTable.note)}</figcaption></figure>` : ""}${item.diagramPlacement === 'under-copy' ? '' : renderDiagrams(item.diagrams)}${item.comparison ? comparison(p, item.comparison) : ''}${item.video ? video(p, item.video) : ''}${animations(p, item.animations)}${item.images?.length ? `<div class="media-gallery${item.images.length > 1 ? ' paired' : ''}">${item.images.map(im => figure(p, im)).join('')}</div>` : ''}`;
const implementationContent = (p, item, copy) => item.mediaLayout === 'diagram-right-images-below'
  ? `<div class="implementation-with-gallery">${splitContent(copy, renderDiagrams(item.diagrams))}<div class="implementation-gallery-below">${mediaContent(p, {...item, diagrams: []})}</div></div>`
  : splitContent(copy, mediaContent(p, item), item.diagramPlacement === 'under-copy' ? renderDiagrams(item.diagrams) : '');
const scanTable = (table, emphasizeResult = false) => table ? `<div class="scan-table"><table><caption>${e(table.caption)}</caption><thead><tr>${table.headers.map(h=>`<th scope="col">${e(h)}</th>`).join('')}</tr></thead><tbody>${table.rows.map(row=>`<tr>${row.map((cell,i)=>i===0?`<th scope="row">${e(cell)}</th>`:`<td>${emphasizeResult && i === row.length - 1 ? prose(cell, [cell]) : e(cell)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : '';
const caseParts = (p, parts = []) => parts.map(part => `<div class="case-part"${part.id ? ` id="${e(part.id)}"` : ""}><h3>${e(part.title)}</h3>${splitContent(part.paragraphs.map(t => `<p>${prose(t, part.highlights)}</p>`).join('') + scanTable(part.table) + flow(part.flow), mediaContent(p, part))}${codeLinks(p, part.links)}</div>`).join('');
const heading = (no, title, label) => `<div class="section-heading"><div><span class="eyebrow">${e(label)}</span><h2>${e(title)}</h2></div><span class="section-no" aria-hidden="true">${no}</span></div>`;

function renderBrowserProjects() {
  const cards = browserProjects.map(project => {
    const features = project.features.map(({title, text, links}) => `<div><dt>${e(title)}</dt><dd>${e(text)}${codeLinks(project, links)}</dd></div>`).join('');
    const source = ext(project.repository, 'GitHub 코드', 'button button-outline');
    const benchmark = project.benchmark;
    return `<article class="browser-project" id="project-${e(project.slug)}">
      <div class="browser-project-intro">
        <p class="eyebrow">${e(project.category)}</p>
        <h3>${e(project.name)}</h3>
        <p class="browser-project-stack">${e(project.technologies.join(' / '))}</p>
        <p>${e(project.description)}</p>
        <div class="browser-project-actions">${ext(project.playUrl, project.playLabel, 'button button-dark')}${source}</div>
      </div>
      <div class="browser-project-media">${mediaContent(project, project)}</div>
      <div class="browser-project-copy">
        <dl class="browser-project-features">${features}</dl>${project.contribution ? `
        <p class="browser-project-contribution">${e(project.contribution)}</p>` : ''}${benchmark ? `
        <div class="browser-project-benchmark">
          ${scanTable(benchmark)}
          <p>${e(benchmark.note)}</p>
          ${ext(benchmark.source, '측정 기록 보기')}
        </div>` : ''}
      </div>
    </article>`;
  }).join('');
  return `<section id="browser-projects" class="section wrap browser-projects" aria-labelledby="browser-projects-title">
    <div class="section-heading"><h2 id="browser-projects-title">브라우저 프로젝트</h2></div>
    <div class="browser-project-grid">${cards}</div>
  </section>`;
}

function header(current) {
  return `<header class="site-header"><div class="header-inner"><a class="wordmark" href="/" aria-label="박장한 포트폴리오 홈"><span class="brand-mark" aria-hidden="true">J.</span><span>박장한<span class="brand-role">${e(profile.roleEnglish.toUpperCase())}</span></span></a><button class="menu-toggle" type="button" aria-expanded="false" aria-controls="main-nav" aria-label="주 메뉴 열기">${icon("menu")}</button><nav id="main-nav" aria-label="주 메뉴"><a href="/#projects"${current === 'project' ? ' aria-current="page"' : ''}>프로젝트</a><a href="/#profile"${current === 'resume' ? ' aria-current="page"' : ''}>프로필</a><a class="nav-contact" href="/#contact">연락하기 ${arrow}</a></nav></div></header>`;
}
function footer() {
  return `<footer class="site-footer wrap"><a class="wordmark" href="/"><span class="brand-mark" aria-hidden="true">J.</span><span>${e(profile.name)}</span></a><p>Game Programming</p><a href="#top">${icon("up")}<span class="sr-only">맨 위로</span></a></footer>`;
}
function contact() {
  return `<section id="contact" class="contact-section contact-compact" aria-label="연락처"><div class="wrap contact-icons"><a class="icon-button" href="mailto:${e(profile.email)}" aria-label="이메일 보내기: ${e(profile.email)}" title="${e(profile.email)}">${icon("mail")}</a>${ext(profile.github, 'GitHub')}${notionProfileLink()}<button type="button" class="icon-button" data-copy-email="${e(profile.email)}" aria-label="이메일 주소 복사" title="이메일 주소 복사">${icon("copy")}</button></div></section>`;
}
function layout({ title, description, route = '/', current = '', body, imagePath = profile.shareImage || asset(featured, featured.cover) }) {
  const canonical = profile.siteUrl + route;
  return `<!doctype html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="theme-color" content="#f5f4f0"><title>${e(title)}</title><meta name="description" content="${e(description)}"><link rel="canonical" href="${e(canonical)}"><meta property="og:type" content="website"><meta property="og:locale" content="ko_KR"><meta property="og:title" content="${e(title)}"><meta property="og:description" content="${e(description)}"><meta property="og:url" content="${e(canonical)}">${imagePath ? `<meta property="og:image" content="${e(profile.siteUrl + imagePath)}">` : ""}<meta name="twitter:card" content="${imagePath ? "summary_large_image" : "summary"}"><link rel="icon" type="image/svg+xml" href="/assets/favicon.svg"><link rel="stylesheet" href="/assets/site.css?v=${cssVersion}"><script src="/assets/site.js?v=${jsVersion}" defer></script></head><body id="top"><a class="skip-link" href="#main">본문으로 건너뛰기</a>${header(current)}<main id="main">${body}</main>${footer()}<dialog class="lightbox" aria-label="이미지 확대 보기"><div class="lightbox-top"><p>이미지 확대 보기</p><button type="button" data-close-lightbox aria-label="이미지 닫기">${icon("close")}</button></div><img alt=""><p class="lightbox-caption"></p></dialog><div class="toast" role="status" aria-live="polite"></div></body></html>\n`;
}
const featured = projects.find(p => p.featured) || projects[0];
if (!featured) throw new Error('공개할 프로젝트가 하나 이상 필요합니다.');
const portrait = profile.portrait
  ? `<img class="portrait-image" src="${e(profile.portrait)}" alt="${e(profile.name)} 증명사진" width="240" height="320">`
  : '<div class="portrait-space" aria-hidden="true"></div>';
function renderProfile(inline = false) {
  return `<div class="${inline ? "inline-profile-body" : "wrap resume-wrap"}"><div class="resume-toolbar">${inline ? "" : `<a class="back-link" href="/#profile">${icon("down")} 메인 프로필</a>`}<button class="icon-button" type="button" data-print${inline ? '="profile"' : ""} aria-label="프로필 인쇄 또는 PDF 저장" title="프로필 인쇄 / PDF 저장">${icon("print")}</button></div><article class="resume"><header class="resume-header"><span class="eyebrow">${e(profile.roleEnglish.toUpperCase())} / TECHNICAL PROFILE</span>${inline ? `<h3 class="profile-name">${e(profile.name)}</h3>` : `<h1>${e(profile.name)}</h1>`}<p class="resume-role">${e(profile.role)}</p><p>${prose(profile.description, profile.highlights)}</p><div class="resume-contact"><a href="mailto:${e(profile.email)}">${icon("mail")}${e(profile.email)}</a>${ext(profile.github,'github.com/msg1150')}<a href="${e(profile.siteUrl)}">msg1150.github.io</a></div></header><section><h2>주요 기술</h2><div class="resume-skills">${profile.skills.map(s => `<div><h3>${e(s.title)}</h3>${renderTechnologies(s.tech.split(", "))}</div>`).join('')}</div></section><section><h2>프로젝트 경험</h2>${projects.map(p => `<article class="resume-project"><div class="resume-project-title"><h3><a href="/#project-${e(p.slug)}">${e(p.name)}</a></h3><span>${e(p.period)}</span></div><p>${e(p.category)}, ${e(p.type)}</p>${p.exhibition ? `<p class="project-exhibition">${e(p.exhibition)}</p>` : ""}<p><strong>담당</strong> ${e(p.role)}</p><ul>${p.cases.map(c => `<li><strong>${e(c.label)}</strong><br>${prose(c.result, c.highlights)}</li>`).join('')}</ul><p class="resume-repo">${ext(p.repository, new URL(p.repository).host + new URL(p.repository).pathname)}</p></article>`).join('')}</section><section><h2>구현과 검증</h2>${projects.map(p => `<p>${e(p.verificationSummary || p.sourceNotice)}</p>`).join("")}</section><footer class="resume-note">프로젝트 기반 기술 프로필, 상세 구현과 영상은 포트폴리오 사이트에서 확인할 수 있습니다.</footer></article></div>`;
}
const home = `<section id="profile" class="wrap unified-profile"><span id="about" class="profile-anchor" aria-hidden="true"></span><div class="profile-intro"><div class="profile-intro-copy"><p class="eyebrow"><span class="accent-dot" aria-hidden="true"></span> PERSONAL PORTFOLIO / ${e(profile.roleEnglish.toUpperCase())}</p><h1>${e(profile.name)}<span>${e(profile.role)}</span></h1><p class="profile-description">${prose(profile.description, profile.highlights)}</p><p class="profile-approach">${prose(profile.approach, profile.highlights)}</p><div class="profile-actions"><a class="button button-dark" href="#projects">프로젝트 보기 ${icon('down')}</a><a class="icon-button" href="mailto:${e(profile.email)}" aria-label="이메일 보내기: ${e(profile.email)}" title="${e(profile.email)}">${icon('mail')}</a>${ext(profile.github,'GitHub')}${notionProfileLink()}<button class="icon-button" type="button" data-copy-email="${e(profile.email)}" aria-label="이메일 주소 복사" title="이메일 주소 복사">${icon('copy')}</button><button class="icon-button" type="button" data-print="profile" aria-label="프로필 인쇄 또는 PDF 저장" title="프로필 인쇄 / PDF 저장">${icon('print')}</button></div><a class="profile-email" href="mailto:${e(profile.email)}">${e(profile.email)}</a></div><div class="portrait-slot">${portrait}</div></div><div class="profile-skill-grid">${profile.skills.map((skill,i)=>`<article class="profile-skill"><div class="profile-skill-title">${icon(['gamepad','route','tools'][i] || 'tools')}<h2>${e(skill.title)}</h2></div>${renderTechnologies(skill.tech.split(', '))}<p>${prose(skill.description, skill.highlights)}</p><a href="#${e(featured.slug)}-${e(skill.anchor)}" class="skill-case-link" aria-label="${e(skill.title)} 구현 사례 보기">구현 사례 ${icon('down')}</a></article>`).join('')}</div><div class="profile-print-document">${renderProfile(true)}</div></section><section id="projects" class="section wrap">${heading('01', '프로젝트', 'SELECTED WORK')}<p class="section-intro">프로젝트 개요부터 구현 과정과 코드까지 이어서 볼 수 있습니다. 읽지 않을 항목은 제목을 눌러 접어 주세요.</p><nav class="project-jump-links" aria-label="프로젝트 바로가기">${projects.map(p=>`<a href="#project-${e(p.slug)}">${e(p.name)} ${icon("down")}</a>`).join("")}<a href="#browser-projects">브라우저 프로젝트 ${icon("down")}</a></nav><div class="project-list">${projects.map((p,i) => renderProject(p, true, i)).join('')}</div></section>${renderBrowserProjects()}${contact()}`;
await writeFile(path.join(root, 'index.html'), layout({ title: `${profile.name}, ${profile.role}`, description: profile.description, body: home }));

function comparison(p, config) {
  const before = typeof config === "object" ? config.before : "fpr-before.webp";
  const after = typeof config === "object" ? config.after : "fpr-after.webp";
  return `<div class="comparison" data-comparison><div class="comparison-controls" role="group" aria-label="1인칭 표시 보정 비교"><button type="button" data-compare="before" aria-pressed="false">보정 비활성화</button><button type="button" data-compare="after" aria-pressed="true">보정 활성화</button></div><figure><a class="image-link" href="${asset(p, after)}" data-lightbox><img src="${asset(p, after)}" alt="보정 활성화: 벽 밀착 상태에서의 로컬 1인칭 무기" loading="lazy" data-compare-image data-before="${asset(p, before)}" data-after="${asset(p, after)}"><span class="zoom-hint">${icon("expand")}</span></a><figcaption data-compare-caption aria-live="polite">보정 활성화, 로컬 1인칭 무기 표시 비교</figcaption></figure><noscript><p>보정 비활성화 상태</p>${figure(p, {file:before,alt:'보정 비활성화 상태의 1인칭 무기',caption:'보정 비활성화'})}</noscript></div>`;
}
function renderProject(p, inline = false, index = 0) {
  const event = p.exhibitionDetails;
  const exhibitionLabel = event ? `<a href="#${e(event.id)}">${e(p.exhibition)}</a>` : e(p.exhibition);
  const exhibition = event ? `<section id="${e(event.id)}" class="project-event" aria-labelledby="${e(event.id)}-title">
    ${splitContent(`<h2 id="${e(event.id)}-title">${e(event.title)}</h2><p class="project-event-date">${e(event.event)}</p><p>${e(event.description)}</p>`, mediaContent(p, event))}
  </section>` : '';
  const scope = `<div class="project-scope"><div><h3>핵심 구현 ${p.cases.length}개</h3><ol>${p.cases.map(c => `<li><a href="#${e(c.id)}">${e(c.navTitle || c.title)} ${icon("down")}</a><p>${e(c.scope || c.title)}</p></li>`).join('')}</ol></div><div><h3>추가 구현</h3><ul>${p.extras.map(x => `<li><a href="#${e(x.id)}">${e(x.title)} ${icon("down")}</a></li>`).join('')}</ul></div></div>`;
  const toc = p.cases.map((c, i) => `<a href="#${e(c.id)}"><span>${String(i+1).padStart(2,'0')}</span>${e(c.navTitle || c.title)}</a>`).join('');
  const cases = p.cases.map((c, i) => {
    const copy = (c.sourceContext ? `<p class="source-context">${e(c.sourceContext)}</p>` : '')
      + `<div class="problem"><span class="mini-label">해결할 문제</span><p>${prose(c.question, c.highlights)}</p></div><div class="case-text"><h3>구현 방식</h3>${c.implementation.map(t => `<p>${prose(t, c.highlights)}</p>`).join('')}</div>${flow(c.flow)}${c.compact ? "" : `<div class="result"><span class="mini-label">적용 결과</span><p>${prose(c.result, c.highlights)}</p></div>`}${codeLinks(p, c.links)}`;
    return `<details open id="${e(c.id)}" class="case-section disclosure"><summary><span class="disclosure-heading"><span class="eyebrow">${String(i+1).padStart(2,'0')} / ${e(c.label)}</span><h3>${e(c.title)}</h3></span><span class="disclosure-action"><span class="when-open"><span class="sr-only">접기</span>${icon("chevron-up")}</span><span class="when-closed"><span class="sr-only">펼치기</span>${icon("chevron-down")}</span></span></summary><div class="disclosure-body">${implementationContent(p, c, copy)}${caseParts(p, c.sections)}</div></details>`;
  }).join('');
  const extras = p.extras.map(x => {
    const copy = `<p>${prose(x.text, x.highlights)}</p>${(x.paragraphs || []).map(t => `<p>${prose(t, x.highlights)}</p>`).join('')}${flow(x.flow)}${x.limit ? `<p class="limit">${prose(x.limit, x.highlights)}</p>` : ''}${codeLinks(p, x.links)}`;
    return `<details open class="extra"${x.id ? ` id="${e(x.id)}"` : ''}><summary>${e(x.title)}<span class="disclosure-action"><span class="when-open"><span class="sr-only">접기</span>${icon("chevron-up")}</span><span class="when-closed"><span class="sr-only">펼치기</span>${icon("chevron-down")}</span></span></summary><div class="extra-body">${splitContent(copy, mediaContent(p, x))}</div></details>`;
  }).join('');
  let body = `<div class="${inline ? "inline-project-body" : "wrap"}">${inline ? "" : `<a class="back-link" href="/#projects">${icon("down")} 프로젝트 목록</a>`}<section class="project-hero"><div class="project-hero-top"><span class="eyebrow">GAMEPLAY & TOOLS / ${e(p.type)}</span><span class="status"><span aria-hidden="true"></span>${e(p.status)}</span></div>${inline ? "" : `<h1>${e(p.name)}</h1>`}<div class="project-overview"><div class="project-overview-copy"><p class="project-lead">${prose(p.description, p.highlights)}</p>${tags(p.technologies)}${p.architecture ? `<p class="project-architecture">${prose(p.architecture, p.highlights)}</p>` : ""}<div class="project-actions">${ext(p.repository, 'GitHub 코드', 'button button-dark')}${p.history ? ext(p.history, "개발 이력", "button button-outline") : ""}${p.technicalDocument ? ext(p.technicalDocument, 'Notion 기술 문서', 'button button-outline') : ''}<a class="button button-outline" href="${e(p.presentation)}" download>PPT 다운로드 ${icon("download")}<span class="file-size">${e(p.presentationSize)}</span></a><a class="inline-link" href="#${e(p.cases[0].id)}">구현 살펴보기 ${icon("down")}</a></div><dl class="project-facts">${p.exhibition ? `<div><dt>전시</dt><dd class="project-exhibition">${exhibitionLabel}</dd></div>` : ""}<div><dt>개발 기간</dt><dd>${e(p.period)}</dd></div><div><dt>프로젝트</dt><dd>${e(p.category)}<br>${e(p.type)}</dd></div><div><dt>담당 역할</dt><dd>${e(p.role)}</dd></div><div><dt>개발 환경</dt><dd>${e(p.engine)}<br>${e(p.technologies.join(" / "))}</dd></div></dl>${codeLinks(p, p.architectureLinks)}</div><div class="project-overview-media">${p.cover ? `<img class="project-banner${p.coverPortrait ? " portrait-banner" : ""}" src="${asset(p,p.cover)}" alt="${e(p.name)} 대표 이미지" width="${p.coverWidth || 910}" height="${p.coverHeight || 513}">` : `<aside class="project-material-note"><span class="eyebrow">WORK IN PROGRESS</span><h3>${e(p.name)}</h3><p>${e(p.materialNotice)}</p><dl><dt>플랫폼</dt><dd>${e(p.platform)}</dd><dt>현재 공개 자료</dt><dd>구현 설명, 코드 링크, PPT</dd></dl></aside>`}</div></div>${exhibition}${scope}</section><div class="project-layout"><aside class="project-toc"><p class="eyebrow">INSIDE THIS PROJECT</p><nav aria-label="프로젝트 상세 목차">${toc}<a href="#additional"><span>+</span>추가 구현</a><a href="#verification"><span>${icon("down")}</span>테스트와 소스</a></nav><a class="toc-github" href="${e(p.repository)}" target="_blank" rel="noopener noreferrer">코드 저장소 ${arrow}<span class="sr-only"> (새 창)</span></a></aside><div class="project-content"><div class="implementation-heading"><span class="eyebrow">CORE IMPLEMENTATIONS</span><h2>핵심 구현 ${p.cases.length}개</h2></div>${cases}<section id="additional" class="case-section additional"><span class="eyebrow">MORE IMPLEMENTATIONS</span><h2>추가 구현</h2><p class="section-intro">구현 설명과 비교 화면을 확인하고, 읽지 않을 항목은 접을 수 있습니다.</p>${extras}</section><details open id="verification" class="case-section verification disclosure"><summary><span class="disclosure-heading"><span class="eyebrow">TESTING & SOURCE</span><h3>${e(p.testingTitle || "경계 조건을 반복해서 확인하기")}</h3></span><span class="disclosure-action"><span class="when-open"><span class="sr-only">접기</span>${icon("chevron-up")}</span><span class="when-closed"><span class="sr-only">펼치기</span>${icon("chevron-down")}</span></span></summary><div class="disclosure-body"><p>${prose(p.testingIntro || "코드 변경 후 같은 조건을 반복 검사할 수 있도록 Unreal Automation Test 시나리오를 작성했습니다.", p.highlights)}</p><ul>${p.testing.map(t => `<li>${prose(t, p.highlights)}</li>`).join('')}</ul>${codeLinks(p, p.testLinks)}${caseParts(p, p.validationSections)}<div class="source-notice"><h3>소스 열람 안내</h3><p>${e(p.sourceNotice)}</p><p>${e(p.blueprintNotice || "")}</p></div>${ext(p.repository, '개인 구현 코드 저장소', 'button button-dark')}</div></details></div></div>${inline ? "" : `<a class="back-to-projects" href="/#projects">${icon("down")} 전체 프로젝트로 돌아가기</a>`}</div>`;
  if (inline) {
    const ids = [...body.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]);
    for (const id of ids) {
      body = body.replaceAll(`id="${id}"`, `id="${e(p.slug)}-${id}"`).replaceAll(`href="#${id}"`, `href="#${e(p.slug)}-${id}"`).replaceAll(`aria-labelledby="${id}"`, `aria-labelledby="${e(p.slug)}-${id}"`);
    }
    return `<details open class="inline-project" id="project-${e(p.slug)}"><summary class="inline-project-summary"><span><span class="eyebrow">PROJECT ${String(index+1).padStart(2,"0")}</span><h2>${e(p.name)}</h2><span class="project-category">${e(p.category)}, ${e(p.type)}</span></span><span class="disclosure-action"><span class="when-open"><span class="sr-only">접기</span>${icon("chevron-up")}</span><span class="when-closed"><span class="sr-only">펼치기</span>${icon("chevron-down")}</span></span></summary>${body}</details>`;
  }
  return body;
}
for (const p of projects) {
  const body = renderProject(p) + contact();
  await mkdir(path.join(root, 'projects', p.slug), { recursive: true });
  await writeFile(path.join(root, 'projects', p.slug, 'index.html'), layout({title:`${p.name}, ${profile.name} 포트폴리오`, description:p.summary, route:projectUrl(p), current:'project', body, imagePath:p.cover ? asset(p,p.cover) : null}));
}
const resumeBody = renderProfile();
await mkdir(path.join(root,'resume'),{recursive:true});
await writeFile(path.join(root,'resume/index.html'),layout({title:`${profile.name}, 기술 프로필`,description:profile.description,route:'/resume/',current:'resume',body:resumeBody}));
await writeFile(path.join(root,'404.html'),layout({title:`페이지를 찾을 수 없습니다, ${profile.name}`,description:'요청한 페이지를 찾을 수 없습니다.',route:'/404.html',body:`<section class="not-found wrap"><span class="eyebrow">404 / PAGE NOT FOUND</span><h1>페이지를 찾을 수 없습니다.</h1><p>주소를 확인하거나 프로젝트 목록에서 다시 살펴봐 주세요.</p><a class="button button-dark" href="/#projects">프로젝트로 돌아가기 ${icon("down")}</a></section>`}));
const routes = ['/',...projects.map(projectUrl),'/resume/'];
await writeFile(path.join(root,'sitemap.xml'),`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${routes.map(r=>`<url><loc>${e(profile.siteUrl+r)}</loc></url>`).join('')}</urlset>\n`);
await writeFile(path.join(root,'robots.txt'),`User-agent: *\nAllow: /\nSitemap: ${profile.siteUrl}/sitemap.xml\n`);
console.log(`Built home, ${projects.length} project page(s), profile, 404 and sitemap.`);
