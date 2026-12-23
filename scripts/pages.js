'use strict';

// 页面正文里的占位注释，在渲染时换成自动生成的内容：
//   <!-- taxonomy -->   全部分类和标签
//   <!-- books --> <!-- movies --> <!-- games -->   source/_data/shelf.yml 里的清单
//   <!-- travel --> <!-- hiking -->   旅行、徒步分类下的文章卡片
const { escapeHTML, stripHTML } = require('hexo-util');

const urlFor = path => hexo.extend.helper.get('url_for').call(hexo, path);

const chips = (items, prefix) => items.filter(item => item.length).sort('-length').map(item =>
  `<a href="${urlFor(item.path)}">${prefix}${escapeHTML(item.name)}<span>${item.length}</span></a>`).join('');

const taxonomy = site => `<h2>分类</h2><div class="taxonomy taxonomy-categories">${chips(site.categories, '')}</div>
<h2>标签</h2><div class="taxonomy">${chips(site.tags, '# ')}</div>`;

const shelf = name => site => Object.entries(site.data.shelf[name]).map(([group, items]) =>
  `<h2>${escapeHTML(group)}<span class="shelf-count">${items.length}</span></h2><div class="shelf">${items.map(({ title, cover }) =>
    `<figure><img src="${cover}" alt="${escapeHTML(title)}" loading="lazy"><figcaption>${escapeHTML(title)}</figcaption></figure>`).join('')}</div>`).join('\n');

// 封面拼图：front matter 的 cover 按图片说明（alt）从正文里挑，缩略图由 COS 实时生成
// 图片要直接放在 <a> 里，否则主题的看图插件会再包一层链接，打乱布局
const collage = post => {
  const images = new Map([...post.content.matchAll(/<img[^>]*>/g)].map(([tag]) =>
    [/alt="([^"]*)"/.exec(tag)?.[1], /src="([^"]*)"/.exec(tag)?.[1]]));
  return (post.cover || []).map((alt, i) => {
    const src = images.get(escapeHTML(alt));
    if (!src) throw new Error(`${post.source}: cover 里的“${alt}”不是正文图片的说明`);
    return `<img src="${src}?imageMogr2/thumbnail/${i ? 500 : 1000}x" alt="">`;
  }).join('');
};

const trips = category => site => {
  const found = site.categories.findOne({ name: category });
  const cards = found ? found.posts.sort('-date').map(post => `<div class="trip">
<a class="trip-cover" href="${urlFor(post.path)}" aria-hidden="true" tabindex="-1">${collage(post)}</a>
<div class="trip-body"><h3><a href="${urlFor(post.path)}">${escapeHTML(post.title)}</a></h3>
<p class="trip-place">📍 ${escapeHTML(post.place || category)}<span>${escapeHTML(post.when || post.date.format('YYYY.MM.DD'))}</span></p>
<p class="trip-excerpt">${escapeHTML(stripHTML(post.excerpt || '').trim())}</p></div></div>`) : [];
  return `<div class="trips">${cards.join('\n')}</div>`;
};

const blocks = { taxonomy, books: shelf('books'), movies: shelf('movies'), games: shelf('games'), travel: trips('旅行'), hiking: trips('徒步') };
const placeholder = /<!-- (taxonomy|books|movies|games|travel|hiking) -->/g;

hexo.extend.filter.register('template_locals', locals => {
  const { page, site } = locals;
  if (page.layout !== 'page' || !page.content) return;
  const content = page.content.replace(placeholder, (_, name) => blocks[name](site));
  // 不改动原页面，否则本地预览刷新后占位注释就没了
  if (content !== page.content) locals.page = Object.create(page, { content: { value: content, enumerable: true } });
});
