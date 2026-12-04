/**
 * TaKey — رودمپ (roadmap checklist).
 *
 * Every item is one GitHub issue: anyone can open the thread and write, the
 * site owner approves, rejects or marks it done from the page itself, and the
 * decision is stored as labels on that issue. Nothing here writes to the
 * repository directly; a later implementation reads the approved issues.
 */
(() => {
  const config = Object.assign(
    {
      apiBase: "",
      repo: "TaaKeey/TaaKeey.github.io",
      owner: "Iran-ian",
      maxComment: 500,
      callbackUrl: "https://taakeey.github.io/auth/callback.html",
      homeUrl: "https://taakeey.github.io/",
    },
    window.TAKEY_CONFIG || {}
  );
  const auth = window.TaKeyAuth;
  const OWNER = String(config.owner || "").toLowerCase();
  const PREFIX = "[رودمپ]";
  const META_START = "<!-- takey-roadmap";
  const META_END = "takey-roadmap -->";
  const KIND_LABELS = { done: "پیاده‌شده", next: "رودمپ آینده" };
  const STATE_LABELS = {
    open: "در انتظار تصمیم",
    approved: "تأییدشده",
    rejected: "ردشده",
    done: "پیاده‌شده",
  };
  const OWNER_ACTIONS = [
    ["approved", "تأیید"],
    ["rejected", "رد"],
    ["done", "پیاده شد"],
    ["open", "بازگشایی"],
  ];

  /* ------------------------------------------------------------- catalog */

  // What already exists on the site. Every line can be discussed here, so the
  // owner can ask for a change without editing the page.
  const DONE = [
    [
      "index-page",
      "صفحهٔ اصلی پیشنهاد",
      "صفحهٔ «پول بر پایه طلا / تا کی؟» با بخش‌های پیشنهاد، حرکت مردمی، منابع و یادآوری محدودیت‌ها؛ نسخهٔ کمپینی، نه طرح تصویب‌شده.",
    ],
    [
      "seo-basics",
      "پایهٔ سئو",
      "canonical، hreflang، متای description، OG و Twitter، JSON-LD (WebSite / Organization / WebPage) و نقشهٔ سایت؛ خودِ صفحهٔ اصلی index است.",
    ],
    [
      "brand-mobile",
      "برند و موبایل",
      "نشان Golden Rial، هدر چسبان، ناوبری رسپانسیو و نسخهٔ موبایل هدر برای خوانایی روی گوشی.",
    ],
    [
      "star-support",
      "حمایت با ستاره",
      "ستارهٔ واقعی روی همین مخزن با حساب GitHub؛ بعد از ستاره‌دادن کل بلوک ستاره پنهان می‌شود (کامیت aac09f2).",
    ],
    [
      "comments",
      "دیدگاه‌ها",
      "دیدگاه روی Issueهای مخزن ثبت می‌شود؛ بدون ورود با حساب سایت و با ورود به نام و آواتار خودِ کاربر.",
    ],
    [
      "replies",
      "پاسخ به دیدگاه",
      "پاسخ به دیدگاه دیگران و شمارش پاسخ‌ها؛ همهٔ متن‌ها با textContent نمایش داده می‌شوند، نه HTML خام.",
    ],
    [
      "auth-one-step",
      "ورود یک‌مرحله‌ای",
      "یک بار ورود با GitHub (OAuth) بدون نصب اپ روی حساب مشارکت‌کننده؛ نگه‌داشتن و تمدید توکن فقط در مرورگر خود کاربر.",
    ],
    [
      "contribute",
      "مشارکت مردمی",
      "پیشنهاد صفحه، محتوای تحلیلی و پیشنهاد ویرایش؛ هر پیشنهاد یک Issue با پیش‌نمایش در contribute/#/u/<login>/<slug> است.",
    ],
    [
      "approve",
      "تأیید پیشنهاد",
      "تأیید یا رد پیشنهاد فقط با حساب مالک سایت؛ پیشنهاد تأییدشده به‌صورت خودکار به صفحهٔ سایت تبدیل و منتشر می‌شود.",
    ],
    [
      "no-install-form",
      "مسیر بدون نصب",
      "اگر ثبت داخل صفحه ممکن نباشد، فرم Issue پیش‌پر در GitHub باز می‌شود و کاربر فقط «Submit new issue» را می‌زند؛ نصب اپ لازم نیست.",
    ],
    [
      "policy",
      "سند سیاستگذاری",
      "صفحهٔ policy/ برای تصمیم‌گیران: برنامهٔ ۳۶ ماهه، لنگر ملی، قاعدهٔ مالی، مالیات و صندوق نسل‌ها، با Article JSON-LD و noindex.",
    ],
    [
      "worker",
      "بک‌اند Worker",
      "Worker روی Cloudflare با CORS محدود به دامنهٔ سایت، محدودیت نرخ درخواست و بدون ذخیره یا لاگ توکن کاربر.",
    ],
    [
      "history",
      "نسخه‌های قبلی",
      "نسخهٔ پیشنهادی (proposal/) و نسخهٔ قبلی سایت (previous/) برای مقایسه و شفافیت تغییرات.",
    ],
    [
      "org-root",
      "ریشهٔ سازمان",
      "انتقال سایت به ریشهٔ سازمان روی https://taakeey.github.io/ با مخزن TaaKeey/TaaKeey.github.io (کامیت 96c0fe0).",
    ],
  ];

  // What is still open. The owner ticks what is approved and rejects the rest.
  const NEXT = [
    [
      "oauth-app",
      "فعال‌کردن OAuth App",
      "ساخت OAuth App کلاسیک و ست‌کردن OAUTH_CLIENT_ID / OAUTH_CLIENT_SECRET روی Worker تا ورود یک‌مرحله‌ای برای همه کامل شود.",
    ],
    [
      "callback-url",
      "به‌روزرسانی Callback",
      "تغییر User authorization callback URL اپ GitHub به https://taakeey.github.io/auth/callback.html تا ورود از دامنهٔ جدید کار کند.",
    ],
    [
      "bot-token",
      "ثبت بدون ورود",
      "ست‌کردن TAKEY_BOT_TOKEN روی Worker تا دیدگاه و پیشنهاد بدون ورود هم داخل صفحه ثبت شود (فعلاً فقط فرم Issue پیش‌پر کار می‌کند).",
    ],
    [
      "old-redirect",
      "ریدایرکت آدرس قدیمی",
      "ریدایرکت ۳۰۱ از iran-ian.github.io/TaKey/... به ریشهٔ جدید تا لینک‌های قدیمی و نتیجه‌های جست‌وجو ۴۰۴ نشوند.",
    ],
    [
      "search-console",
      "ثبت در Search Console",
      "ثبت دامنه و نقشهٔ سایت در Google Search Console و Bing، بررسی ایندکس‌شدن و پیگیری خطاهای خزش.",
    ],
    [
      "roadmap-page",
      "همین صفحهٔ رودمپ",
      "چک‌لیست با کامنت Issueمحور؛ تأیید مالک روی Issue می‌نشیند و پیاده‌سازی بعدی از همان‌جا خوانده می‌شود (همین تغییر).",
    ],
    [
      "star-count",
      "شمارندهٔ ستاره",
      "نمایش تعداد ستاره‌ها در فوتر بعد از پنهان‌شدن بلوک ستاره، بدون برگرداندن دکمهٔ ستاره.",
    ],
    [
      "edit-comment",
      "ویرایش دیدگاه",
      "امکان ویرایش یا حذف دیدگاه توسط نویسندهٔ آن، با مهلت کوتاه و نشان «ویرایش‌شده».",
    ],
    [
      "public-stats",
      "آمار عمومی",
      "شمار دیدگاه‌ها، پیشنهادها و موارد تأییدشدهٔ رودمپ روی صفحه، به‌صورت عددی و بدون داده شخصی.",
    ],
    [
      "policy-model",
      "مدل عددی سیاست",
      "افزودن مدل عددی و سناریوهای سند سیاست: نرخ تبدیل، پشتوانه، عرضهٔ پول و اثر بر قیمت‌ها.",
    ],
    [
      "easy-language",
      "نسخهٔ ساده",
      "خلاصهٔ کوتاه و سادهٔ پیشنهاد برای خواندن آسان‌تر روی گوشی و اشتراک‌گذاری در شبکه‌های اجتماعی.",
    ],
    [
      "english-page",
      "نسخهٔ انگلیسی",
      "نسخهٔ انگلیسی صفحهٔ اصلی و رودمپ برای مخاطب بیرون از ایران و سئوی بین‌المللی، با hreflang متقابل.",
    ],
  ];

  const ITEMS = DONE.map(([slug, title, details]) => ({ slug, title, details, kind: "done" }))
    .concat(NEXT.map(([slug, title, details]) => ({ slug, title, details, kind: "next" })));

  /* ------------------------------------------------------------- state */

  let session = auth.session();
  let isOwner = false;
  let busy = false;
  let items = new Map(); // slug -> issue (from /api/roadmap)
  let threads = new Map(); // slug -> comments array (loaded on demand)
  let openSlug = "";

  const el = (id) => document.getElementById(id);
  const fa = (value) => Number(value).toLocaleString("fa-IR");
  const doneList = el("roadmap-done");
  const nextList = el("roadmap-next");
  const stateEl = el("roadmap-state");
  const loginNote = el("roadmap-login");

  function h(tag, props, children) {
    const node = document.createElement(tag);
    if (props) {
      for (const key of Object.keys(props)) {
        const value = props[key];
        if (value === undefined || value === null) continue;
        if (key === "class") node.className = value;
        else if (key === "text") node.textContent = value;
        else if (key === "onclick") node.addEventListener("click", value);
        else node.setAttribute(key, value);
      }
    }
    for (const child of [].concat(children || [])) {
      if (child) node.append(child);
    }
    return node;
  }

  function issueOf(slug) {
    return items.get(slug) || null;
  }

  function itemState(item) {
    const issue = issueOf(item.slug);
    if (!issue) return item.kind === "done" ? "done" : "open";
    return issue.state;
  }

  function ticked(item) {
    const state = itemState(item);
    return state === "done" || state === "approved";
  }

  function setState(message, isError) {
    stateEl.textContent = message || "";
    stateEl.style.color = isError ? "#f0c2b6" : "";
  }

  function signIn() {
    auth.login(location.pathname + location.hash).catch((error) => {
      setState(auth.messageFor(error), true);
    });
  }

  function issueBody(item, login) {
    return [
      META_START,
      JSON.stringify({
        v: 1,
        slug: item.slug,
        kind: item.kind,
        title: item.title,
        author: login,
        created: new Date().toISOString(),
      }),
      META_END,
      "",
      "### " + KIND_LABELS[item.kind],
      "",
      "**" + item.title + "**",
      "",
      item.details,
      "",
      "نویسندهٔ گفت‌وگو: @" + login,
    ].join("\n");
  }

  // The no-write fallback: the same issue, opened in GitHub's own form so the
  // logged-in visitor submits it with their own session.
  function issueFormUrl(item) {
    const url = new URL("https://github.com/" + config.repo + "/issues/new");
    url.searchParams.set("title", PREFIX + " · " + item.slug);
    url.searchParams.set("body", issueBody(item, session && session.user ? session.user.login : ""));
    return url.toString();
  }

  /* ------------------------------------------------------------ threads */

  async function loadState() {
    try {
      const data = await auth.request("/api/roadmap");
      items = new Map();
      for (const issue of data.items || []) {
        items.set(issue.slug, issue);
      }
    } catch (error) {
      setState("دریافت وضعیت رودمپ ممکن نشد؛ بعداً دوباره تلاش کنید.", true);
      items = new Map();
    }
    render();
  }

  function threadBox(item) {
    const box = h("div", { class: "rm-thread", hidden: "" });
    box.dataset.slug = item.slug;
    return box;
  }

  function commentNodes(item) {
    const comments = threads.get(item.slug) || [];
    if (!comments.length) {
      return [h("p", { class: "rm-hint", text: "هنوز نوشته‌ای در این بحث نیست؛ اولین نفر باش." })];
    }
    return comments.map((comment) =>
      h("div", { class: "rm-comment" }, [
        h("div", { class: "rm-comment-meta" }, [
          h("a", {
            href: comment.user ? comment.user.html_url : "#",
            target: "_blank",
            text: comment.user ? "@" + comment.user.login : "مهمان",
          }),
          h("span", { text: new Date(comment.created_at).toLocaleDateString("fa-IR") }),
        ]),
        h("p", { class: "rm-comment-body", text: comment.body || "" }),
        h("a", { class: "rm-open", href: comment.html_url, target: "_blank", text: "در GitHub" }),
      ])
    );
  }

  function threadForm(item) {
    const form = h("form", { class: "rm-form" });
    const label = h("label", { for: "rm-text-" + item.slug, text: "نوشتهٔ تو در این بحث" });
    const textarea = h("textarea", {
      id: "rm-text-" + item.slug,
      rows: "3",
      maxlength: String(config.maxComment || 500),
      placeholder: "نظر، نقد یا پیشنهادت را بنویس…",
      required: "",
    });
    const status = h("p", { class: "rm-hint", role: "status", "aria-live": "polite" });
    const submit = h("button", { class: "btn small", type: "submit", text: "ثبت نوشته" });
    form.append(label, textarea, h("div", { class: "rm-form-foot" }, [submit]), status);
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (!session) {
        signIn();
        return;
      }
      const text = textarea.value.trim();
      if (!text) return;
      submit.disabled = true;
      status.textContent = "در حال ثبت…";
      try {
        const issue = issueOf(item.slug);
        await auth.api("/api/comments/" + issue.number + "/replies", {
          method: "POST",
          body: { body: text },
        });
        textarea.value = "";
        await loadThread(item.slug);
        status.textContent = "ثبت شد.";
      } catch (error) {
        status.textContent = auth.messageFor(error);
        status.style.color = "#f0c2b6";
      } finally {
        submit.disabled = false;
      }
    });
    return form;
  }

  function threadContent(item) {
    const issue = issueOf(item.slug);
    const parts = [];
    if (!session) {
      parts.push(
        h("p", { class: "rm-hint" }, [
          h("button", { class: "btn small", type: "button", text: "ورود با GitHub", onclick: signIn }),
          h("span", { text: " برای نوشتن، با حساب GitHub وارد شو؛ نیازی به نصب اپ نیست." }),
        ])
      );
    }
    if (!issue) {
      parts.push(
        h("p", {
          class: "rm-hint",
          text:
            "این مورد هنوز بحث ندارد. «شروع بحث» یک Issue در مخزن می‌سازد؛ اگر ثبت داخل صفحه ممکن نبود، فرم آمادهٔ GitHub باز می‌شود.",
        })
      );
      parts.push(
        h("button", { class: "btn small gold", type: "button", text: "شروع بحث", onclick: () => startThread(item) })
      );
      return parts;
    }
    parts.push(h("p", { class: "rm-hint" }, [
      h("span", { text: "بحث در " }),
      h("a", { href: issue.html_url, target: "_blank", text: "Issue #" + issue.number }),
      h("span", { text: " · وضعیت: " + STATE_LABELS[issue.state] }),
    ]));
    parts.push(...commentNodes(item));
    if (session) parts.push(threadForm(item));
    return parts;
  }

  async function startThread(item) {
    if (busy) return;
    if (!session) {
      signIn();
      return;
    }
    busy = true;
    const box = document.querySelector('.rm-thread[data-slug="' + item.slug + '"]');
    if (box) box.replaceChildren(h("p", { class: "rm-hint", text: "در حال ساخت بحث…" }));
    try {
      const data = await auth.api("/api/roadmap/thread", {
        method: "POST",
        body: { slug: item.slug, kind: item.kind, title: item.title, details: item.details },
      });
      items.set(item.slug, data.item);
      await loadThread(item.slug);
      render();
    } catch (error) {
      // The signed-in token may not be allowed to write; GitHub's own form
      // still records the issue on behalf of the same account.
      if (error && (error.status === 403 || error.status === 401)) {
        window.open(issueFormUrl(item), "_blank", "noopener");
        setState("فرم ساخت Issue در GitHub باز شد؛ همان‌جا «Submit new issue» را بزن، بعد صفحه را دوباره بارگذاری کن.", false);
      } else {
        setState(auth.messageFor(error), true);
      }
      if (box) box.replaceChildren(...threadContent(item));
    } finally {
      busy = false;
    }
  }

  async function loadThread(slug) {
    const issue = issueOf(slug);
    if (!issue) return;
    try {
      const data = await auth.request("/api/comments/" + issue.number);
      threads.set(slug, data.replies || []);
    } catch (error) {
      threads.set(slug, []);
    }
  }

  async function toggleThread(item) {
    const box = document.querySelector('.rm-thread[data-slug="' + item.slug + '"]');
    if (!box) return;
    if (!box.hidden) {
      box.hidden = true;
      openSlug = "";
      return;
    }
    openSlug = item.slug;
    box.hidden = false;
    await loadThread(item.slug);
    box.replaceChildren(...threadContent(item));
  }

  async function decide(item, decision) {
    if (busy || !isOwner) return;
    busy = true;
    try {
      let issue = issueOf(item.slug);
      if (!issue) {
        const created = await auth.api("/api/roadmap/thread", {
          method: "POST",
          body: { slug: item.slug, kind: item.kind, title: item.title, details: item.details },
        });
        issue = created.item;
        items.set(item.slug, issue);
      }
      await auth.api("/api/roadmap/" + issue.number + "/state", {
        method: "POST",
        body: { decision },
      });
      setState("وضعیت «" + item.title + "» روی " + STATE_LABELS[decision] + " ثبت شد.", false);
      await loadState();
      if (openSlug) {
        await loadThread(openSlug);
      }
    } catch (error) {
      setState(auth.messageFor(error), true);
    } finally {
      busy = false;
    }
  }

  /* ------------------------------------------------------------- render */

  function ownerActions(item) {
    const actions = h("span", { class: "rm-owner" });
    for (const [decision, label] of OWNER_ACTIONS) {
      actions.append(
        h("button", {
          class: "rm-chip",
          type: "button",
          text: label,
          onclick: () => decide(item, decision),
        })
      );
    }
    return actions;
  }

  function itemNode(item) {
    const issue = issueOf(item.slug);
    const state = itemState(item);
    const node = h("li", { class: "rm-item", id: "rm-" + item.slug });
    node.append(
      h("div", { class: "rm-head" }, [
        h("span", { class: "rm-box" + (ticked(item) ? " on" : ""), "aria-hidden": "true", text: ticked(item) ? "✓" : "" }),
        h("div", { class: "rm-text" }, [
          h("h3", {}, [
            h("span", { text: item.title }),
            h("span", { class: "rm-badge " + state, text: STATE_LABELS[state] }),
          ]),
          h("p", { class: "rm-details", text: item.details }),
          h("div", { class: "rm-actions" }, [
            h("button", {
              class: "rm-chip dark",
              type: "button",
              text: (issue ? "بحث (" + fa(issue.comments) + ")" : "شروع بحث"),
              onclick: () => toggleThread(item),
            }),
            issue
              ? h("a", { class: "rm-open", href: issue.html_url, target: "_blank", text: "Issue #" + issue.number })
              : null,
            isOwner ? ownerActions(item) : null,
          ]),
        ]),
      ])
    );
    node.append(threadBox(item));
    return node;
  }

  function render() {
    const done = ITEMS.filter((item) => item.kind === "done");
    const next = ITEMS.filter((item) => item.kind === "next");
    doneList.replaceChildren(...done.map(itemNode));
    nextList.replaceChildren(...next.map(itemNode));
    const approved = next.filter((item) => itemState(item) === "approved").length;
    const doneCount = el("count-done");
    const nextCount = el("count-next");
    if (doneCount) doneCount.textContent = "· " + fa(done.length) + " مورد";
    if (nextCount) {
      nextCount.textContent =
        "· " + fa(next.length) + " مورد · " + fa(approved) + " تأییدشده";
    }
    loginNote.replaceChildren();
    if (isOwner) {
      loginNote.append(h("span", { text: "تو با حساب مالک سایت وارد شده‌ای؛ می‌توانی هر مورد را تأیید، رد یا پیاده‌شده علامت بزنی." }));
    } else if (session) {
      loginNote.append(h("span", { text: "وارد شده‌ای: می‌توانی در بحث هر مورد بنویسی. تأیید و رد فقط با حساب مالک سایت است." }));
    } else {
      loginNote.append(
        h("span", { text: "برای نوشتن در بحث‌ها با حساب GitHub وارد شو." }),
        h("button", { class: "btn small secondary", type: "button", text: "ورود", onclick: signIn })
      );
    }
  }

  async function boot() {
    session = auth.session();
    if (session) {
      try {
        const me = await auth.me();
        isOwner = Boolean(me && me.login && String(me.login).toLowerCase() === OWNER);
      } catch (error) {
        isOwner = false;
      }
    }
    await loadState();
  }

  boot();
})();
