/* ---------- Crops page (SUS-07) ----------
   Renders the catalogue from CropState (config/crops.json), keeps the
   requested crop separate from the crop whose data is displayed, and shows a
   persistent coming-soon message when a not-yet-live crop is selected.
   Cards are native <button> elements (keyboard accessible); reference links
   sit outside the buttons so both stay independently operable.
   The navbar crop dropdown is synced two-way with the cards (page-local:
   see setupDropdownSync below). */
(function () {
  "use strict";

  var $ = function (id) {
    return document.getElementById(id);
  };
  var esc = function (s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return {
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      }[c];
    });
  };
  /* defense-in-depth: only http(s) links are rendered, anything else degrades to # */
  var safeUrl = function (u) {
    u = String(u == null ? "" : u);
    return /^https?:\/\//i.test(u) ? u : "#";
  };

  var container = null;
  var statusBox = null;
  var dropdown = null;

  function statusPillClass(status) {
    return status === "live" ? "p-in" : status === "next" ? "p-soon" : "p-pend";
  }

  function renderCards() {
    var crops = CropState.crops;
    var html = "";
    for (var i = 0; i < crops.length; i++) {
      var c = crops[i];
      var agencies = (c.agencies || [])
        .map(function (a) {
          return esc(a.name);
        })
        .join(" &middot; ");
      var dataset =
        c.dataset && c.dataset.url
          ? '<a href="' +
            esc(safeUrl(c.dataset.url)) +
            '" target="_blank" rel="noopener">' +
            esc(c.dataset.label) +
            '<span class="visually-hidden">(opens in a new window)</span></a>'
          : c.dataset && c.dataset.label
            ? esc(c.dataset.label)
            : "To be linked";
      html +=
        '<article class="crop-card" data-crop="' +
        esc(c.id) +
        '" role="listitem">' +
        '<button type="button" class="crop-select" data-crop="' +
        esc(c.id) +
        '" aria-pressed="false" aria-describedby="cropStatus" aria-labelledby="crop-name-' +
        esc(c.id) +
        " crop-status-" +
        esc(c.id) +
        '">' +
        '<span class="crop-head">' +
        '<span class="crop-name" id="crop-name-' +
        esc(c.id) +
        '">' +
        esc(c.name) +
        "</span>" +
        '<i class="bi bi-check-circle-fill crop-check" aria-hidden="true"></i>' +
        '<span class="pill ' +
        statusPillClass(c.status) +
        '" id="crop-status-' +
        esc(c.id) +
        '">' +
        esc(c.statusLabel || c.status) +
        "</span>" +
        "</span>" +
        '<span class="crop-meta">' +
        esc(
          c.category === "agricultural"
            ? "Agricultural crop"
            : "Plantation crop",
        ) +
        "</span>" +
        (agencies
          ? '<span class="crop-agencies">Data: ' + agencies + "</span>"
          : "") +
        '<span class="crop-eudr">EUDR commodity: <b>' +
        (c.eudr && c.eudr.commodity ? "Yes" : "No") +
        "</b>" +
        (c.eudr && c.eudr.note
          ? '<small class="crop-eudr-note">' + esc(c.eudr.note) + "</small>"
          : "") +
        "</span>" +
        "</button>" +
        '<div class="crop-refs"><span>Reference:</span> ' +
        dataset +
        "</div>" +
        "</article>";
    }
    container.setAttribute("role", "list");
    container.innerHTML = html;
  }

  function bannerHTML() {
    var req = CropState.requestedCrop;
    var disp = CropState.displayed;
    var out = "";
    if (CropState.invalidParam) {
      out +=
        '<div class="note crop-note"><b>Unknown crop &ldquo;' +
        esc(CropState.invalidParam) +
        "&rdquo;.</b> " +
        (req && req.id !== CropState.defaultCrop
          ? "Falling back to your saved selection <b>" + esc(req.name) + "</b>."
          : "Showing <b>" + esc(disp.name) + "</b>.") +
        "</div>";
    }
    if (req && req.status !== "live") {
      out +=
        '<div class="note crop-note"><b>' +
        esc(req.name) +
        " is coming soon.</b> " +
        "Selected: <b>" +
        esc(req.name) +
        "</b> &middot; data shown: <b>" +
        esc(disp.name) +
        "</b>. " +
        "The charts on the other Sustainability pages continue to show oil-palm data.</div>";
    }
    return out;
  }

  function updateUI() {
    var req = CropState.requested;
    var cards = container.querySelectorAll(".crop-card");
    for (var i = 0; i < cards.length; i++) {
      var on = cards[i].getAttribute("data-crop") === req;
      cards[i].classList.toggle("is-selected", on);
      cards[i]
        .querySelector(".crop-select")
        .setAttribute("aria-pressed", on ? "true" : "false");
    }
    statusBox.innerHTML = bannerHTML();
    if (dropdown && dropdown.value !== CropState.requested) {
      dropdown.value = CropState.requested;
    }
  }

  /* Two-way navbar dropdown sync (page-local, SUS-07).
     The shared js/nav.js attaches a change handler to #crop that resets the
     select to oil palm and redirects to this page. On THIS page only, the
     select is replaced with a listener-free clone — js/nav.js and
     partials/nav.html stay untouched and other pages keep the original
     behaviour — and the clone is driven through CropState, so the dropdown,
     cards, URL, saved preference and banner always agree. No competing or
     duplicate handlers exist on this page after the swap. */
  function setupDropdownSync() {
    var select = document.getElementById("crop");
    if (!select || !select.parentNode || typeof CropState === "undefined")
      return;
    var clone = select.cloneNode(true);
    select.parentNode.replaceChild(clone, select);
    clone.addEventListener("change", function () {
      if (clone.value && CropState.ready) {
        CropState.setRequested(clone.value);
      }
    });
    dropdown = clone;
    dropdown.value = CropState.requested;
  }

  function renderCatalogueNote() {
    var note = $("cropCatalogueNote");
    if (!note) return;
    note.innerHTML =
      "Catalogue: <b>config/crops.json</b>" +
      (CropState.source === "fallback"
        ? " &mdash; unavailable, using the built-in copy"
        : "") +
      (CropState.updated
        ? " &middot; verified " + esc(CropState.updated)
        : "") +
      " &middot; selection: valid <b>?crop=</b> &gt; saved &gt; oil palm.";
  }

  /* keyboard support: arrow keys move focus across the card grid */
  function columnsOf(buttons) {
    if (!buttons.length) return 1;
    var top = buttons[0].offsetTop;
    var cols = 0;
    for (var i = 0; i < buttons.length && buttons[i].offsetTop === top; i++)
      cols++;
    return Math.max(1, cols);
  }

  function onKeydown(e) {
    var keys = {
      ArrowRight: 1,
      ArrowLeft: 1,
      ArrowDown: 1,
      ArrowUp: 1,
      Home: 1,
      End: 1,
    };
    if (!keys[e.key]) return;
    var buttons = Array.prototype.slice.call(
      container.querySelectorAll(".crop-select"),
    );
    var i = buttons.indexOf(document.activeElement);
    if (i < 0) return;
    e.preventDefault();
    var cols = columnsOf(buttons);
    var next = i;
    if (e.key === "ArrowRight") next = Math.min(i + 1, buttons.length - 1);
    if (e.key === "ArrowLeft") next = Math.max(i - 1, 0);
    if (e.key === "ArrowDown") next = Math.min(i + cols, buttons.length - 1);
    if (e.key === "ArrowUp") next = Math.max(i - cols, 0);
    if (e.key === "Home") next = 0;
    if (e.key === "End") next = buttons.length - 1;
    buttons[next].focus();
  }

  function init() {
    container = $("cropList");
    statusBox = $("cropStatus");
    if (!container || !statusBox || typeof CropState === "undefined") {
      if (container) {
        container.innerHTML =
          '<p class="note">The crop catalogue could not be loaded. Please reload the page.</p>';
      }
      return;
    }

    /* swap the dropdown synchronously, before the config fetch resolves, so
       the shared nav.js redirect handler is never live on this page */
    setupDropdownSync();

    CropState.load().then(function () {
      renderCards();
      updateUI();
      renderCatalogueNote();
      CropState.subscribe(function () {
        updateUI();
      });

      container.addEventListener("click", function (e) {
        var b = e.target.closest ? e.target.closest(".crop-select") : null;
        if (b) CropState.setRequested(b.getAttribute("data-crop"));
      });
      container.addEventListener("keydown", onKeydown);
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
