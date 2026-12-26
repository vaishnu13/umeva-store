import { BRAND_CONFIG, MATERIALS, PRODUCTS } from "./config.js?v=20261226";

// =========================================================
// Cinematic Preloader & Page-to-Page Curtain Choreography
// =========================================================
(function initPreloaderAndCurtain() {
  const prefersReduced = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
  const preloader = document.getElementById("umevaPreloader");
  const curtain = document.getElementById("umevaCurtain");

  if (preloader && !prefersReduced) {
    const countEl = document.getElementById("preloaderCount");
    const portalImg = document.getElementById("portalImg");
    const reel = [
      "assets/img/drops/tee-obsidian-white.webp",
      "assets/img/drops/women-obsidian-satin-dress.webp",
      "assets/img/drops/polo-obsidian.webp",
      "assets/img/drops/women-sequin-set.webp",
      "assets/img/drops/tee-samurai-gold.webp",
      "assets/img/drops/women-crimson-ruched-dress.webp",
      "assets/img/drops/tee-shinobi.webp",
      "assets/img/drops/women-obsidian-lace-set.webp",
      "assets/img/drops/tee-ronin-blue.webp",
      "assets/img/product-track-jacket.jpg",
    ];
    // Preload images for instant zero-flicker frame flips inside the portal
    reel.forEach((src) => {
      const im = new Image();
      im.src = src;
    });

    const duration = 2100;
    const start = performance.now();
    let finished = false;
    let lastIdx = -1;

    const finishPreloader = () => {
      if (finished) return;
      finished = true;
      preloader.classList.add("is-done");
      document.body.classList.remove("is-preloading");
    };

    // Step 1: Open the center vertical portal cleanly between UM and EVA
    requestAnimationFrame(() => preloader.classList.add("is-open"));
    // Hard failsafe & click-to-skip
    setTimeout(finishPreloader, duration + 900);
    preloader.addEventListener("click", finishPreloader, { once: true });

    function step(now) {
      if (finished) return;
      const elapsed = now - start;
      const t = Math.min(1, elapsed / duration);
      const eased = 1 - Math.pow(1 - t, 2.1);
      const progress = Math.round(eased * 100);
      if (countEl) countEl.textContent = `${String(progress).padStart(2, "0")}%`;

      const idx = Math.min(reel.length - 1, Math.floor(t * reel.length * 1.3) % reel.length);
      if (portalImg && idx !== lastIdx) {
        lastIdx = idx;
        portalImg.src = reel[idx];
      }

      if (t < 1) {
        requestAnimationFrame(step);
      } else {
        // Step 2: Close portal -> Snap UM + EVA into bold gold UMEVA -> Wipe up into Duo Hero
        preloader.classList.remove("is-open");
        preloader.classList.add("is-closing");
        setTimeout(() => preloader.classList.add("is-locked"), 320);
        setTimeout(finishPreloader, 800);
      }
    }
    requestAnimationFrame(step);
  } else if (preloader) {
    preloader.classList.add("is-done");
    document.body.classList.remove("is-preloading");
  }

  // Smooth curtain transition on internal HTML page links
  if (curtain && !prefersReduced) {
    document.addEventListener("click", (e) => {
      const link = e.target.closest("a[href]");
      if (!link) return;
      const href = link.getAttribute("href");
      if (
        !href ||
        href.startsWith("#") ||
        href.startsWith("http") ||
        href.startsWith("mailto:") ||
        link.hasAttribute("download") ||
        link.target === "_blank"
      ) {
        return;
      }
      e.preventDefault();
      curtain.classList.add("is-active");
      setTimeout(() => {
        window.location.href = href;
      }, 460);
    });
  }

  // Scroll-triggered luxury reveal for sections & cards (never hide tall product-grid sections)
  const revealTargets = document.querySelectorAll(
    "section:not(.hero):not(.page-hero):not(:has(#productGrid)), .dept-card, .drop-card, .material-card"
  );
  if ("IntersectionObserver" in window && !prefersReduced) {
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting || entry.boundingClientRect.top < window.innerHeight) {
            entry.target.classList.add("is-visible");
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.01, rootMargin: "100px 0px 100px 0px" }
    );
    revealTargets.forEach((el) => {
      if (el.getBoundingClientRect().top < window.innerHeight + 60) {
        el.classList.add("is-visible");
      } else {
        el.classList.add("reveal-on-scroll");
        io.observe(el);
      }
    });
  }
})();

const CART_KEY = "umeva_editorial_bag_v1";
const USER_KEY = "umeva_member_user_v1";
const COUPON_KEY = "umeva_active_coupon_v1";
const ORDERS_KEY = "umeva_orders_v1";

const COUPONS = {
  UMEVA15: { pct: 15, label: "15% OFF First Order", firstOrderOnly: true },
  ARCHIVE10: { pct: 10, label: "10% OFF Archive 01", firstOrderOnly: false },
};

let cart = loadCart();
let currentUser = loadUser();
let activeCoupon = localStorage.getItem(COUPON_KEY) || "";
const pageKey = document.body.dataset.page || "home";
const defaultFilterMap = {
  home: "all",
  men: "men",
  women: "women",
  collections: "all",
  drops: "all",
  cart: "all",
  login: "all",
};
let activeFilter = defaultFilterMap[pageKey] || "all";
let searchQuery = "";
let sortBy = "featured";
let currentModalProduct = null;
let selectedColor = "";
let selectedSize = "";

// Header scroll transition (keep solid on inner sub-pages)
const header = document.getElementById("siteHeader");
const onScroll = () =>
  header?.classList.toggle("is-scrolled", pageKey !== "home" || window.scrollY > 40);
window.addEventListener("scroll", onScroll, { passive: true });
onScroll();

function formatINR(n) {
  return `${BRAND_CONFIG.currencySymbol}${n.toLocaleString("en-IN")}`;
}

function loadCart() {
  try {
    return JSON.parse(localStorage.getItem(CART_KEY) || "[]");
  } catch {
    return [];
  }
}

function loadUser() {
  try {
    return JSON.parse(localStorage.getItem(USER_KEY) || "null");
  } catch {
    return null;
  }
}

function getOrders() {
  try {
    return JSON.parse(localStorage.getItem(ORDERS_KEY) || "[]");
  } catch {
    return [];
  }
}

function hasPreviousOrder(email) {
  if (!email) return false;
  return getOrders().some((o) => (o.email || "").toLowerCase() === email.toLowerCase());
}

function calculateTotals() {
  const subtotal = cart.reduce((s, x) => s + x.price * x.qty, 0);
  const coupon = COUPONS[activeCoupon];
  let discount = 0;
  let couponNote = "";
  if (coupon && subtotal > 0) {
    const email = currentUser?.email || "";
    if (coupon.firstOrderOnly && hasPreviousOrder(email)) {
      couponNote = "UMEVA15 applies to first orders only.";
    } else {
      discount = Math.round((subtotal * coupon.pct) / 100);
      couponNote = `${activeCoupon} applied — ${coupon.label}`;
    }
  }
  return { subtotal, discount, total: Math.max(0, subtotal - discount), couponNote };
}

function applyCoupon(code) {
  const clean = (code || "").trim().toUpperCase();
  if (!clean) {
    activeCoupon = "";
    localStorage.removeItem(COUPON_KEY);
    updateCartUI();
    return { ok: true, msg: "Coupon removed." };
  }
  const c = COUPONS[clean];
  if (!c) return { ok: false, msg: "Invalid coupon. Try UMEVA15 or ARCHIVE10." };
  if (c.firstOrderOnly && currentUser?.email && hasPreviousOrder(currentUser.email)) {
    return { ok: false, msg: "UMEVA15 is valid on your first order only." };
  }
  activeCoupon = clean;
  localStorage.setItem(COUPON_KEY, clean);
  updateCartUI();
  return { ok: true, msg: `${clean} applied — ${c.label}!` };
}

function saveCart() {
  localStorage.setItem(CART_KEY, JSON.stringify(cart));
  updateCartUI();
}

function renderMaterials() {
  const grid = document.getElementById("materialsGrid");
  if (!grid) return;
  grid.innerHTML = MATERIALS.map(
    (m) => `
      <article class="material-card">
        <span class="material-code">${m.code}</span>
        <h3>${m.name}</h3>
        <p class="material-meta">${m.origin} • ${m.use}</p>
        <p>${m.notes}</p>
      </article>`
  ).join("");
}

function renderProducts() {
  const grid = document.getElementById("productGrid");
  if (!grid) return;
  let list =
    activeFilter === "all"
      ? [...PRODUCTS]
      : PRODUCTS.filter((p) => p.category === activeFilter || (p.tags && p.tags.includes(activeFilter)));

  // Homepage shows only curated 3-piece spotlight (not all 18 dumped on index!)
  if (pageKey === "home") {
    const featuredIds = ["umv-001", "umv-002", "umv-007"];
    list = featuredIds.map((id) => PRODUCTS.find((p) => p.id === id)).filter(Boolean);
  }

  if (searchQuery) {
    const q = searchQuery.toLowerCase();
    list = list.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.subtitle.toLowerCase().includes(q) ||
        p.material.toLowerCase().includes(q) ||
        p.gsm.toLowerCase().includes(q) ||
        p.colors.some((c) => c.name.toLowerCase().includes(q))
    );
  }

  if (sortBy === "price-asc") list.sort((a, b) => a.price - b.price);
  if (sortBy === "price-desc") list.sort((a, b) => b.price - a.price);

  const countEl = document.getElementById("catalogCount");
  if (countEl) countEl.textContent = `Showing ${list.length} piece${list.length === 1 ? "" : "s"}`;

  if (!list.length) {
    grid.innerHTML = `<p class="body-text" style="grid-column:1/-1;text-align:center;padding:48px 0;">No pieces match your search.</p>`;
    return;
  }

function renderMediaMarkup(p) {
  if (p.image) {
    return `<img src="${p.image}" alt="${p.name}" loading="lazy" style="${p.imgFilter ? `filter:${p.imgFilter};` : ""}" />`;
  }
  return `
    <div class="spec-plate">
      <div class="spec-plate-top"><span>${p.id.toUpperCase()}</span><span>${p.gsm}</span></div>
      <div class="spec-plate-center">
        <img src="assets/symbols/umeva-logo.svg" alt="" width="54" height="31" />
        <span class="spec-plate-sil">${p.specTitle || p.name}</span>
      </div>
      <div class="spec-plate-foot"><span>${p.categoryLabel}</span><span>Studio Spec</span></div>
    </div>`;
}

  grid.innerHTML = list
    .map(
      (p) => `
      <article class="product-card" data-open-product="${p.id}">
        <div class="product-media">
          ${renderMediaMarkup(p)}
          <div class="product-quick-label">Quick View</div>
        </div>
        <div class="product-info">
          <h3 class="product-name">${p.name}</h3>
          <span class="product-price">${formatINR(p.price)}</span>
        </div>
        <p class="product-sub">${p.subtitle}</p>
      </article>`
    )
    .join("");
}

function openProductModal(id) {
  const p = PRODUCTS.find((x) => x.id === id);
  if (!p) return;
  currentModalProduct = p;
  selectedColor = p.colors[0].name;
  selectedSize = p.sizes[Math.min(1, p.sizes.length - 1)];

  document.getElementById("modalProductCategory").textContent = `${p.categoryLabel} • ${p.gsm}`;
  document.getElementById("modalProductTitle").textContent = p.name;
  document.getElementById("modalProductPrice").textContent = formatINR(p.price);
  document.getElementById("modalProductDesc").textContent = p.description;
  document.getElementById("modalProductSpecs").innerHTML = [
    `<strong>Material:</strong> ${p.material}`,
    `<strong>Fit:</strong> ${p.fit}`,
    `<strong>Care:</strong> ${p.care}`,
    ...p.specs,
  ]
    .map((s) => `<li>${s}</li>`)
    .join("");

  const img = document.getElementById("modalProductImg");
  const mv = document.getElementById("modalModelViewer");
  if (p.modelUrl) {
    img.classList.add("hidden");
    mv.classList.remove("hidden");
    mv.src = p.modelUrl;
  } else {
    mv.classList.add("hidden");
    img.classList.remove("hidden");
    img.src = p.image || "assets/symbols/umeva-logo.svg";
    img.alt = p.name;
    img.style.filter = p.imgFilter || "";
    img.style.objectFit = p.image ? "cover" : "contain";
    img.style.padding = p.image ? "0" : "24%";
  }

  const swatches = document.getElementById("modalColorSwatches");
  swatches.innerHTML = p.colors
    .map(
      (c, i) => `
      <button type="button" class="swatch ${i === 0 ? "is-active" : ""}" style="background:${c.hex}" title="${c.name}" aria-label="${c.name}" data-color="${c.name}"></button>`
    )
    .join("");
  swatches.querySelectorAll(".swatch").forEach((b) =>
    b.addEventListener("click", () => {
      swatches.querySelectorAll(".swatch").forEach((x) => x.classList.remove("is-active"));
      b.classList.add("is-active");
      selectedColor = b.dataset.color;
    })
  );

  const sizes = document.getElementById("modalSizeButtons");
  sizes.innerHTML = p.sizes
    .map((s) => `<button type="button" class="size-btn ${s === selectedSize ? "is-active" : ""}" data-size="${s}">${s}</button>`)
    .join("");
  sizes.querySelectorAll(".size-btn").forEach((b) =>
    b.addEventListener("click", () => {
      sizes.querySelectorAll(".size-btn").forEach((x) => x.classList.remove("is-active"));
      b.classList.add("is-active");
      selectedSize = b.dataset.size;
    })
  );

  document.getElementById("productDialog").showModal();
}

function addToCart(p, color, size) {
  const key = `${p.id}_${color}_${size}`;
  const found = cart.find((x) => x.key === key);
  if (found) found.qty += 1;
  else cart.push({ key, id: p.id, name: p.name, price: p.price, image: p.image, color, size, qty: 1 });
  saveCart();
}

function getCartTotal() {
  return calculateTotals().total;
}

function updateHeaderAuthUI() {
  const authLink = document.getElementById("headerAuthLink");
  if (!authLink) return;
  if (currentUser?.email) {
    authLink.textContent = currentUser.name ? currentUser.name.split(" ")[0] : "Member";
    authLink.title = `Signed in as ${currentUser.email}`;
  } else {
    authLink.textContent = "Sign In";
  }
}

function updateCartUI() {
  updateHeaderAuthUI();
  const count = cart.reduce((s, x) => s + x.qty, 0);
  const { subtotal, discount, total, couponNote } = calculateTotals();
  const countEl = document.getElementById("cartCount");
  if (countEl) countEl.textContent = String(count);
  const drawerCountEl = document.getElementById("cartDrawerCount");
  if (drawerCountEl) drawerCountEl.textContent = String(count);
  const cartTotalEl = document.getElementById("cartTotal");
  if (cartTotalEl) cartTotalEl.textContent = formatINR(total);
  const checkoutTotalEl = document.getElementById("checkoutTotal");
  if (checkoutTotalEl) checkoutTotalEl.textContent = formatINR(total);

  const pageSubEl = document.getElementById("cartPageSubtotal");
  if (pageSubEl) pageSubEl.textContent = formatINR(subtotal);
  const pageDiscRow = document.getElementById("cartPageDiscountRow");
  const pageDiscEl = document.getElementById("cartPageDiscount");
  if (pageDiscRow && pageDiscEl) {
    pageDiscRow.classList.toggle("hidden", discount <= 0);
    pageDiscEl.textContent = `−${formatINR(discount)}`;
  }
  const pageTotalEl = document.getElementById("cartPageTotal");
  if (pageTotalEl) pageTotalEl.textContent = formatINR(total);
  const couponMsgEl = document.getElementById("couponMessage");
  if (couponMsgEl && couponNote) couponMsgEl.textContent = couponNote;

  const container = document.getElementById("cartItems");
  if (container) {
    if (!cart.length) {
      container.innerHTML = `<p class="body-text" style="text-align:center;margin-top:48px;">Your bag is empty.</p>`;
    } else {
      container.innerHTML = cart
        .map(
          (item) => `
          <div class="cart-item">
            <img src="${item.image || "assets/symbols/umeva-logo.svg"}" alt="${item.name}" style="${item.image ? "" : "object-fit:contain;padding:12px;"}" />
            <div>
              <p class="cart-item-title">${item.name}</p>
              <p class="cart-item-meta">${item.color} • Size ${item.size}</p>
              <div class="qty-row">
                <button type="button" data-qty="-1" data-key="${item.key}">−</button>
                <span>${item.qty}</span>
                <button type="button" data-qty="1" data-key="${item.key}">+</button>
              </div>
            </div>
            <div style="text-align:right;">
              <div style="font-size:13.5px;color:var(--gold-light);">${formatINR(item.price * item.qty)}</div>
              <button type="button" class="link-like" style="font-size:10px;margin-top:8px;" data-remove="${item.key}">Remove</button>
            </div>
          </div>`
        )
        .join("");
    }
  }

  const pageList = document.getElementById("cartPageItems");
  if (pageList) {
    if (!cart.length) {
      pageList.innerHTML = `
        <div style="text-align:center;padding:48px 16px;">
          <p class="body-text" style="margin:0 0 20px;">Your Shopping Bag is empty.</p>
          <a href="collections.html" class="btn-solid" style="display:inline-block;">Explore Archive 01</a>
        </div>`;
    } else {
      pageList.innerHTML = cart
        .map(
          (item) => `
          <div class="cart-page-item">
            <img src="${item.image || "assets/symbols/umeva-logo.svg"}" alt="${item.name}" style="${item.image ? "" : "object-fit:contain;padding:16px;"}" />
            <div>
              <p class="cart-item-title">${item.name}</p>
              <p class="cart-item-meta">${item.color} • Size ${item.size}</p>
              <div class="qty-row">
                <button type="button" data-qty="-1" data-key="${item.key}">−</button>
                <span>${item.qty}</span>
                <button type="button" data-qty="1" data-key="${item.key}">+</button>
              </div>
            </div>
            <div style="text-align:right;">
              <div style="font-size:16px;color:var(--gold-light);">${formatINR(item.price * item.qty)}</div>
              <button type="button" class="link-like" style="font-size:10px;margin-top:10px;" data-remove="${item.key}">Remove</button>
            </div>
          </div>`
        )
        .join("");
    }
  }
}

function buildOrderURL(customer = null) {
  if (!cart.length) return null;
  const lines = ["Hello UMEVA Concierge — Archive 01 Order:"];
  cart.forEach((x, i) => lines.push(`${i + 1}. ${x.name} (${x.color}, ${x.size}) × ${x.qty} = ${formatINR(x.price * x.qty)}`));
  lines.push(`Total: ${formatINR(getCartTotal())}`);
  if (customer) {
    lines.push(`Name: ${customer.name} | Phone: ${customer.phone}`);
    lines.push(`Address: ${customer.address}, ${customer.city} - ${customer.pincode}`);
  }
  const body = encodeURIComponent(lines.join("\n"));
  if (BRAND_CONFIG.whatsappNumber) return `https://wa.me/${BRAND_CONFIG.whatsappNumber}?text=${body}`;
  return `mailto:${BRAND_CONFIG.conciergeEmail}?subject=${encodeURIComponent("UMEVA Order")}&body=${body}`;
}

// Events
document.querySelectorAll("dialog").forEach((d) =>
  d.addEventListener("click", (e) => {
    if (e.target === d) d.close();
  })
);
document.querySelectorAll("[data-close-dialog]").forEach((b) =>
  b.addEventListener("click", () => document.getElementById(b.dataset.closeDialog)?.close())
);

document.getElementById("productGrid")?.addEventListener("click", (e) => {
  const card = e.target.closest("[data-open-product]");
  if (card) openProductModal(card.dataset.openProduct);
});

["cartItems", "cartPageItems"].forEach((listId) => {
  document.getElementById(listId)?.addEventListener("click", (e) => {
    const q = e.target.closest("[data-qty]");
    if (q) {
      const item = cart.find((x) => x.key === q.dataset.key);
      if (item) {
        item.qty += Number(q.dataset.qty);
        if (item.qty <= 0) cart = cart.filter((x) => x.key !== item.key);
        saveCart();
      }
    }
    const rm = e.target.closest("[data-remove]");
    if (rm) {
      cart = cart.filter((x) => x.key !== rm.dataset.remove);
      saveCart();
    }
  });
});

document.querySelectorAll(".filter-pill").forEach((pill) =>
  pill.addEventListener("click", () => {
    document.querySelectorAll(".filter-pill").forEach((p) => {
      p.classList.remove("is-active");
      p.setAttribute("aria-selected", "false");
    });
    pill.classList.add("is-active");
    pill.setAttribute("aria-selected", "true");
    activeFilter = pill.dataset.filter;
    renderProducts();
  })
);

document.getElementById("modalAddToBagBtn")?.addEventListener("click", () => {
  if (!currentModalProduct) return;
  addToCart(currentModalProduct, selectedColor, selectedSize);
  document.getElementById("productDialog")?.close();
  window.location.href = "cart.html";
});

document.getElementById("openCartBtn")?.addEventListener("click", () => {
  if (pageKey !== "cart") window.location.href = "cart.html";
});
["openSizeGuideHeader", "openSizeGuideMobile", "openSizeGuideFooter"].forEach((id) =>
  document.getElementById(id)?.addEventListener("click", () => {
    document.getElementById("mobileNav").hidden = true;
    document.getElementById("sizeGuideDialog").showModal();
  })
);

const mobileMenuBtn = document.getElementById("mobileMenuBtn");
const mobileNav = document.getElementById("mobileNav");
mobileMenuBtn.addEventListener("click", () => {
  const open = mobileNav.hidden;
  mobileNav.hidden = !open;
  mobileMenuBtn.setAttribute("aria-expanded", String(open));
});
mobileNav.querySelectorAll("a").forEach((a) => a.addEventListener("click", () => (mobileNav.hidden = true)));

// Live .glb / .gltf loader in Showroom (only present on pages with #localModelInput)
document.getElementById("localModelInput")?.addEventListener("change", (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  const url = URL.createObjectURL(file);
  document.getElementById("showroomPoster")?.classList.add("hidden");
  const mv = document.getElementById("atelierModelViewer");
  mv?.classList.remove("hidden");
  if (mv) mv.src = url;
  const status = document.getElementById("modelStatus");
  if (status) status.textContent = `Loaded live 3D model: ${file.name}`;
});

// Checkout
// Coupon form & quick chips on cart.html
document.getElementById("couponForm")?.addEventListener("submit", (e) => {
  e.preventDefault();
  const code = document.getElementById("couponInput")?.value || "";
  const res = applyCoupon(code);
  const msg = document.getElementById("couponMessage");
  if (msg) msg.textContent = res.msg;
});

document.querySelectorAll("[data-apply-coupon]").forEach((btn) =>
  btn.addEventListener("click", () => {
    const code = btn.dataset.applyCoupon;
    const inp = document.getElementById("couponInput");
    if (inp) inp.value = code;
    const res = applyCoupon(code);
    const msg = document.getElementById("couponMessage");
    if (msg) msg.textContent = res.msg;
  })
);

// Email Sign-In on login.html (unlocks UMEVA15 15% OFF first order)
const loginForm = document.getElementById("emailLoginForm");
if (loginForm) {
  const memberBox = document.getElementById("memberStatusBox");
  const renderMemberState = () => {
    if (currentUser?.email) {
      loginForm.classList.add("hidden");
      memberBox?.classList.remove("hidden");
      document.getElementById("memberEmailDisplay").textContent = currentUser.email;
      document.getElementById("memberNameDisplay").textContent = currentUser.name || "UMEVA Member";
    } else {
      loginForm.classList.remove("hidden");
      memberBox?.classList.add("hidden");
    }
  };
  renderMemberState();

  loginForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const name = document.getElementById("loginName").value.trim();
    const email = document.getElementById("loginEmail").value.trim();
    if (!email) return;
    currentUser = { name: name || "Member", email, joinedAt: new Date().toISOString() };
    localStorage.setItem(USER_KEY, JSON.stringify(currentUser));
    if (!hasPreviousOrder(email) && !activeCoupon) {
      applyCoupon("UMEVA15");
    }
    updateHeaderAuthUI();
    renderMemberState();
  });

  document.getElementById("signOutBtn")?.addEventListener("click", () => {
    currentUser = null;
    localStorage.removeItem(USER_KEY);
    updateHeaderAuthUI();
    renderMemberState();
  });
}

const checkoutFormEl = document.getElementById("checkoutForm");
if (checkoutFormEl && currentUser) {
  if (checkoutFormEl.elements.name && !checkoutFormEl.elements.name.value) {
    checkoutFormEl.elements.name.value = currentUser.name || "";
  }
  if (checkoutFormEl.elements.email && !checkoutFormEl.elements.email.value) {
    checkoutFormEl.elements.email.value = currentUser.email || "";
  }
}

let selectedPayMethod = "PhonePe";
let pendingOrderData = null;

document.querySelectorAll("[data-pay-method]").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll("[data-pay-method]").forEach((b) => b.classList.remove("is-active"));
    btn.classList.add("is-active");
    selectedPayMethod = btn.dataset.payMethod || "PhonePe";
    const payBtn = document.getElementById("checkoutPayBtn");
    const hint = document.getElementById("checkoutMethodHint");
    if (payBtn) payBtn.textContent = selectedPayMethod === "Razorpay" ? "Pay via Card / NetBanking" : `Pay with ${selectedPayMethod}`;
    if (hint) {
      hint.textContent =
        selectedPayMethod === "Razorpay"
          ? "Razorpay Cards / NetBanking ready. Add your live Key ID in js/config.js after KYC."
          : `Instant ${selectedPayMethod} UPI deep-link & QR checkout.`;
    }
  });
});

document.getElementById("proceedCheckoutBtn")?.addEventListener("click", () => {
  if (!cart.length) return;
  document.getElementById("cartDialog")?.close();
  document.getElementById("checkoutForm")?.classList.remove("hidden");
  document.getElementById("upiPayPanel")?.classList.add("hidden");
  document.getElementById("checkoutSubmitRow")?.classList.remove("hidden");
  document.getElementById("orderConfirmedBox")?.classList.add("hidden");
  document.getElementById("checkoutDialog")?.showModal();
});
document.getElementById("whatsappBagBtn")?.addEventListener("click", () => {
  const url = buildOrderURL();
  if (url) window.open(url, "_blank", "noopener,noreferrer");
});
document.getElementById("checkoutWhatsAppBtn")?.addEventListener("click", () => {
  const data = Object.fromEntries(new FormData(document.getElementById("checkoutForm")).entries());
  const url = buildOrderURL(data.name ? data : null);
  if (url) window.open(url, "_blank", "noopener,noreferrer");
});

const finalizeOrderConfirmation = (data, method, ref) => {
  const total = getCartTotal();
  const orderId = `UMV-${Date.now().toString().slice(-6)}`;
  const orders = getOrders();
  orders.push({ id: orderId, ref, method, email: data.email, total, coupon: activeCoupon, date: new Date().toISOString() });
  localStorage.setItem(ORDERS_KEY, JSON.stringify(orders));
  activeCoupon = "";
  localStorage.removeItem(COUPON_KEY);
  cart = [];
  saveCart();

  const formEl = document.getElementById("checkoutForm");
  const box = document.getElementById("orderConfirmedBox");
  const sub = document.getElementById("confirmedOrderSub");
  const meta = document.getElementById("confirmedOrderMeta");
  if (formEl && box && meta) {
    formEl.classList.add("hidden");
    box.classList.remove("hidden");
    if (sub) sub.textContent = `Receipt sent to ${data.email}. Dispatch update will arrive on ${data.phone}.`;
    meta.innerHTML = `
      <div><span>Order ID</span><strong>${orderId}</strong></div>
      <div><span>Payment Method</span><strong>${method}</strong></div>
      <div><span>Payment Ref / UTR</span><strong>${ref}</strong></div>
      <div><span>Customer</span><strong>${data.name}</strong></div>
      <div><span>Delivery City</span><strong>${data.city} — ${data.pincode}</strong></div>
      <div><span>Total Paid</span><strong>₹${total.toLocaleString("en-IN")}</strong></div>
    `;
  }
};

document.getElementById("checkoutForm")?.addEventListener("submit", (e) => {
  e.preventDefault();
  const data = Object.fromEntries(new FormData(e.currentTarget).entries());
  pendingOrderData = data;
  const total = getCartTotal();
  const msg = document.getElementById("checkoutMessage");

  if (selectedPayMethod === "Razorpay") {
    if (BRAND_CONFIG.razorpayKeyId && window.Razorpay) {
      new window.Razorpay({
        key: BRAND_CONFIG.razorpayKeyId,
        amount: total * 100,
        currency: "INR",
        name: BRAND_CONFIG.brandName,
        description: "Archive 01 Order",
        prefill: { name: data.name, email: data.email, contact: data.phone },
        theme: { color: "#d4b475" },
        handler: (r) => finalizeOrderConfirmation(data, "Razorpay", r.razorpay_payment_id),
      }).open();
      return;
    }
    const ref = `RZP-PREVIEW-${Date.now().toString().slice(-6)}`;
    finalizeOrderConfirmation(data, "Razorpay (Preview)", ref);
    return;
  }

  // PhonePe / Paytm / GPay / Any UPI flow
  const upiPanel = document.getElementById("upiPayPanel");
  const submitRow = document.getElementById("checkoutSubmitRow");
  const qrWrap = document.getElementById("upiQrWrap");
  const titleEl = document.getElementById("upiPanelTitle");
  const subEl = document.getElementById("upiPanelSub");
  const deepLinkBtn = document.getElementById("upiDeepLinkBtn");
  const utrInput = document.getElementById("upiUtrInput");

  submitRow?.classList.add("hidden");
  upiPanel?.classList.remove("hidden");
  if (titleEl) titleEl.textContent = `Pay ₹${total.toLocaleString("en-IN")} via ${selectedPayMethod}`;

  if (BRAND_CONFIG.upiId) {
    const upiUri = `upi://pay?pa=${encodeURIComponent(BRAND_CONFIG.upiId)}&pn=${encodeURIComponent(BRAND_CONFIG.upiMerchantName || "UMEVA")}&am=${total}&cu=INR&tn=${encodeURIComponent("UMEVA Order")}`;
    if (qrWrap) {
      qrWrap.innerHTML = `<img src="https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(upiUri)}" alt="UMEVA UPI QR Code" />`;
    }
    if (subEl) subEl.textContent = `Scan with ${selectedPayMethod} or tap below to pay ${BRAND_CONFIG.upiId}`;
    if (deepLinkBtn) {
      deepLinkBtn.href = upiUri;
      deepLinkBtn.textContent = `Open ${selectedPayMethod} App (₹${total.toLocaleString("en-IN")})`;
      deepLinkBtn.classList.remove("hidden");
    }
  } else {
    if (qrWrap) qrWrap.innerHTML = "";
    if (subEl) subEl.textContent = "Preview Mode: Add your real UPI ID (upiId) in js/config.js to generate a live PhonePe / Paytm QR & app link. Enter any reference below to test confirmation.";
    deepLinkBtn?.classList.add("hidden");
    if (utrInput && !utrInput.value) utrInput.value = `UTR${Date.now().toString().slice(-9)}`;
  }
  if (msg) msg.textContent = "";
});

document.getElementById("confirmUpiOrderBtn")?.addEventListener("click", () => {
  if (!pendingOrderData) return;
  const utr = document.getElementById("upiUtrInput")?.value.trim() || `UTR${Date.now().toString().slice(-9)}`;
  finalizeOrderConfirmation(pendingOrderData, `${selectedPayMethod} UPI`, utr);
});

document.getElementById("printReceiptBtn")?.addEventListener("click", () => window.print());

document.getElementById("waitlistForm")?.addEventListener("submit", (e) => {
  e.preventDefault();
  const input = document.getElementById("waitlistInput");
  const val = input.value.trim();
  if (!val) return;
  document.getElementById("waitlistMessage").textContent = `Registered for Archive 01 private access: ${val}`;
  input.value = "";
});

document.getElementById("catalogSearch")?.addEventListener("input", (e) => {
  searchQuery = e.target.value.trim();
  renderProducts();
});
document.getElementById("catalogSort")?.addEventListener("change", (e) => {
  sortBy = e.target.value;
  renderProducts();
});

renderMaterials();
renderProducts();
updateCartUI();
