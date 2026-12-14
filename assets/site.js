(() => {
  'use strict';
  document.documentElement.classList.add('js-enabled');

  const menu = document.querySelector('#siteNav');
  const toggle = document.querySelector('#menuToggle');
  const setMenu = (open, restoreFocus = false) => {
    if (!menu || !toggle) return;
    menu.classList.toggle('is-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.querySelector('[data-menu-label]').textContent = open ? '收起' : '菜单';
    if (restoreFocus) toggle.focus();
  };
  toggle?.addEventListener('click', () => setMenu(toggle.getAttribute('aria-expanded') !== 'true'));
  menu?.addEventListener('click', event => {
    if (event.target.closest('a')) setMenu(false);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && toggle?.getAttribute('aria-expanded') === 'true') setMenu(false, true);
  });
  document.addEventListener('click', event => {
    if (!event.target.closest('.site-header')) setMenu(false);
  });
  const compact = matchMedia('(max-width: 50em)');
  compact.addEventListener('change', event => { if (!event.matches) setMenu(false); });

  const topButton = document.querySelector('#scrollTop');
  if (topButton) {
    const updateTop = () => { topButton.hidden = window.scrollY < 600; };
    window.addEventListener('scroll', updateTop, { passive: true });
    topButton.addEventListener('click', () => {
      window.scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
      document.querySelector('.brand')?.focus({ preventScroll: true });
    });
    updateTop();
  }

  const search = document.querySelector('#articleSearch');
  const cards = [...document.querySelectorAll('[data-search-card]')];
  const count = document.querySelector('#resultCount');
  const empty = document.querySelector('#searchEmpty');
  if (search && count && empty) {
    const topics = document.querySelector('#topicFilter');
    const filters = [...(topics?.querySelectorAll('[data-topic-filter]') ?? [])];
    let topic = '';

    const setTopic = value => {
      topic = value;
      filters.forEach(button => {
        button.setAttribute('aria-pressed', String(button.dataset.topicFilter === topic));
      });
    };

    const index = window.articleSearchIndex;
    const related = document.querySelector('#relatedResults');
    const links = document.querySelector('#relatedLinks');
    const normal = text => text.normalize('NFKC').toLowerCase().replace(/[，,。？?！!、：:“”‘’]/gu, '');
    // Each space-separated term must match. Long spoken queries can contain a known phrase.
    const score = (title, aliases, terms) => {
      let rank = 0;
      for (const term of terms) {
        if (title === term) rank += 100;
        else if (aliases.includes(term)) rank += 80;
        else if (title.includes(term)) rank += 50;
        else if (aliases.some(alias => alias.includes(term))) rank += 20;
        else {
          const length = Math.max(0, ...aliases.map(alias => term.includes(alias) ? alias.length : 0));
          if (length < 2) return 0;
          rank += length;
        }
      }
      return rank;
    };

    const showRelated = terms => {
      if (!related || !links) return 0;
      links.replaceChildren();
      related.hidden = true;
      if (!index || !terms.length) return 0;
      const hits = [];
      for (const [href, kind, title, category, aliases] of index.rows) {
        if (topic && topic !== category) continue;
        const rank = score(normal(title), aliases, terms);
        if (rank) hits.push({href, kind, title, rank});
      }
      hits.sort((a, b) => b.rank - a.rank);
      let parent = links;
      hits.forEach(({href, kind, title}, position) => {
        if (position === 5) {
          parent = document.createElement('details');
          const summary = document.createElement('summary');
          summary.textContent = `其余 ${hits.length - position} 条相关内容`;
          parent.append(summary);
          links.append(parent);
        }
        const link = document.createElement('a');
        const label = document.createElement('small');
        label.textContent = kind;
        link.href = window.location?.protocol === "file:" ? href : href.replace(/^index[.]html#/, "./#");
        link.append(label, title);
        parent.append(link);
      });
      related.hidden = !hits.length;
      return hits.length;
    };

    const filter = () => {
      const words = normal(search.value).trim().split(/\s+/).filter(Boolean);
      const matches = showRelated(words);
      let visible = 0;
      cards.forEach(card => {
        const aliases = index?.cards[card.getAttribute('href')] ?? [];
        const matchesTopic = !topic || card.dataset.topic === topic;
        card.hidden = !matchesTopic || (words.length > 0 && !score(normal(card.textContent), aliases, words));
        if (!card.hidden) visible += 1;
      });
      count.textContent = matches
        ? (visible ? `${visible} 篇文章 · ${matches} 条相关内容` : `找到 ${matches} 条相关内容`)
        : words.length || topic ? `找到 ${visible} 篇文章` : `全部文章 · ${cards.length} 篇`;
      empty.hidden = visible + matches > 0;
    };
    if (topics && filters.length) {
      topics.hidden = false;
      filters.forEach(button => button.addEventListener('click', () => {
        setTopic(button.dataset.topicFilter);
        filter();
      }));
    }
    search.addEventListener('input', event => { if (!event.isComposing) filter(); });
    search.addEventListener('compositionend', filter);
    search.addEventListener('keydown', event => {
      if (event.isComposing || event.keyCode === 229) return;
      if (event.key === 'Escape' && search.value) {
        event.preventDefault();
        search.value = '';
        filter();
      } else if (event.key === 'Enter' && search.value.trim()) {
        event.preventDefault();
        const first = links?.querySelector('a') ?? cards.find(card => !card.hidden);
        first?.focus();
      }
    });
    document.querySelector('#clearSearch')?.addEventListener('click', () => {
      search.value = '';
      setTopic('');
      filter();
      search.focus();
    });
    filter();
  }

  const dialog = document.querySelector('#imageDialog');
  if (dialog && typeof dialog.showModal === 'function') {
    const picture = dialog.querySelector('img');
    const caption = dialog.querySelector('#imageCaption');
    let previousOverflow = '';
    document.querySelectorAll('a[data-img]').forEach(link => {
      link.addEventListener('click', event => {
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0) return;
        event.preventDefault();
        const title = link.dataset.title || link.querySelector('img')?.alt || link.textContent.trim();
        picture.src = link.href;
        picture.alt = title;
        caption.textContent = title;
        previousOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        dialog.showModal();
      });
    });
    dialog.querySelector('button').addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
    dialog.addEventListener('close', () => {
      document.body.style.overflow = previousOverflow;
      picture.removeAttribute('src');
    });
  }
})();
