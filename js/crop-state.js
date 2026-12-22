/* Inquira Lab - crop selection state (SUS-07).
   Loads /config/crops.json, validates crop IDs, tracks the REQUESTED crop
   separately from the crop whose data is DISPLAYED, persists the selection
   and keeps the ?crop= URL parameter in sync (back/forward friendly).

   Selection priority: valid URL ?crop=  >  saved selection (localStorage)  >  oil palm.
   localStorage failures degrade silently to URL / in-memory state.

   Asset versioning: crops.html defines window.INQ_CROPS_ASSET_V and versioned
   ?v= URLs; the config fetch below uses the same version so a catalogue change
   never serves a stale cached copy (nginx caches statics for 7 days).

   Prepared for future shared-navigation integration (guide §6.9): js/nav.js is
   intentionally left untouched at this stage; it can later call
   CropState.setRequested() and CropState.subscribe() instead of redirecting.
   Nothing here attaches to the navbar or overrides its listeners. */
(function () {
  "use strict";

  var CONFIG_URL =
    "/config/crops.json" +
    (window.INQ_CROPS_ASSET_V ? "?v=" + window.INQ_CROPS_ASSET_V : "");
  var STORAGE_KEY = "inq.crop";
  var DEFAULT_CROP = "palm";
  var VALID_STATUS = { live: 1, next: 1, planned: 1 };

  /* Emergency copy of config/crops.json, used only when the catalogue cannot
     be fetched so the page still renders. Keep in sync with config/crops.json. */
  var FALLBACK = [
    {
      id: "palm",
      name: "Oil palm",
      category: "plantation",
      status: "live",
      statusLabel: "Live prototype",
      agencies: ["MPOB", "MSPO (formerly MPOCC)", "MPOC", "MPOA"],
      eudr: true,
    },
    {
      id: "rubber",
      name: "Rubber",
      category: "plantation",
      status: "next",
      statusLabel: "Next",
      agencies: ["Lembaga Getah Malaysia (MRB)", "DOSM", "IRSG", "ANRPC"],
      eudr: true,
    },
    {
      id: "cocoa",
      name: "Cocoa",
      category: "plantation",
      status: "planned",
      statusLabel: "Planned",
      agencies: ["Lembaga Koko Malaysia (MCB)", "ICCO"],
      eudr: true,
    },
    {
      id: "coconut",
      name: "Coconut",
      category: "plantation",
      status: "planned",
      statusLabel: "Planned",
      agencies: ["Department of Agriculture (DOA)", "MARDI", "FAOSTAT"],
      eudr: false,
    },
    {
      id: "pepper",
      name: "Pepper",
      category: "plantation",
      status: "planned",
      statusLabel: "Planned",
      agencies: ["Lembaga Lada Malaysia (MPB)"],
      eudr: false,
    },
    {
      id: "paddy",
      name: "Paddy",
      category: "agricultural",
      status: "planned",
      statusLabel: "Planned",
      agencies: ["Department of Agriculture (DOA)", "MADA", "KPKM", "IRRI"],
      eudr: false,
    },
    {
      id: "durian",
      name: "Durian",
      category: "agricultural",
      status: "planned",
      statusLabel: "Planned",
      agencies: ["Department of Agriculture (DOA)", "FAMA", "DOSM"],
      eudr: false,
    },
  ];

  var config = null; /* { crops, source: 'config'|'fallback', updated } */
  var requested = DEFAULT_CROP;
  var invalidParam = null; /* raw invalid ?crop= value, if any */
  var storageAvailable = null;
  var listeners = [];
  var readyPromise = null;

  function probeStorage() {
    if (storageAvailable !== null) return storageAvailable;
    try {
      localStorage.setItem("inq.crop.probe", "1");
      localStorage.removeItem("inq.crop.probe");
      storageAvailable = true;
    } catch (e) {
      storageAvailable = false;
    }
    return storageAvailable;
  }

  function cropById(id) {
    if (!config) return null;
    for (var i = 0; i < config.crops.length; i++) {
      if (config.crops[i].id === id) return config.crops[i];
    }
    return null;
  }

  function validId(id) {
    return typeof id === "string" && id && cropById(id) ? id : null;
  }

  function normalise(data) {
    if (!data || !Array.isArray(data.crops) || !data.crops.length) {
      throw new Error("catalogue is empty or malformed");
    }
    var seen = Object.create(null);
    var crops = [];
    for (var i = 0; i < data.crops.length; i++) {
      var c = data.crops[i];
      if (!c || typeof c.id !== "string" || !c.id || seen[c.id]) continue;
      seen[c.id] = true;
      if (!VALID_STATUS[c.status]) c.status = "planned";
      if (!Array.isArray(c.agencies)) c.agencies = [];
      if (!c.eudr || typeof c.eudr !== "object")
        c.eudr = { commodity: false, note: "" };
      crops.push(c);
    }
    if (!crops.length) throw new Error("no valid crop entries");
    /* validate the default against the LOCAL crop list: the shared config
       is not assigned yet, so validId() cannot be used here */
    var def = DEFAULT_CROP;
    for (var di = 0; di < crops.length; di++) {
      if (crops[di].id === data.defaultCrop) {
        def = data.defaultCrop;
        break;
      }
    }
    return {
      crops: crops,
      defaultCrop: def,
      source: "config",
      updated: data.updated || null,
    };
  }

  function readSaved() {
    if (!probeStorage()) return null;
    try {
      return validId(localStorage.getItem(STORAGE_KEY));
    } catch (e) {
      return null;
    }
  }

  function persist(id) {
    if (!probeStorage()) return false;
    try {
      localStorage.setItem(STORAGE_KEY, id);
      return true;
    } catch (e) {
      return false;
    }
  }

  function urlCrop() {
    try {
      return new URLSearchParams(location.search).get("crop");
    } catch (e) {
      return null;
    }
  }

  function resolveInitial() {
    var raw = urlCrop();
    if (raw === null || raw === "") {
      var saved = readSaved();
      requested = saved || config.defaultCrop;
      return;
    }
    var v = validId(raw);
    if (v) {
      requested = v;
      persist(v);
      return;
    }
    invalidParam = raw;
    requested = readSaved() || config.defaultCrop;
  }

  function notify(reason) {
    for (var i = 0; i < listeners.length; i++) {
      try {
        listeners[i]({
          requested: requested,
          displayed: displayed().id,
          reason: reason,
        });
      } catch (e) {
        /* a broken listener must not break selection */
      }
    }
  }

  function displayed() {
    var r = cropById(requested);
    if (r && r.status === "live") return r;
    return cropById(config.defaultCrop) || config.crops[0];
  }

  function pushUrl(id) {
    try {
      var u = new URL(location.href);
      u.searchParams.set("crop", id);
      history.pushState({ inqCrop: id }, "", u);
    } catch (e) {
      /* history API unavailable - state still works */
    }
  }

  function setRequested(id, opts) {
    opts = opts || {};
    var v = validId(id);
    if (!v) return false;
    var changed = v !== requested;
    requested = v;
    invalidParam = null;
    persist(v);
    if (opts.updateUrl !== false && changed) pushUrl(v);
    if (changed || opts.force) notify(opts.reason || "user");
    return true;
  }

  function load() {
    if (readyPromise) return readyPromise;
    readyPromise = fetch(CONFIG_URL)
      .then(function (r) {
        if (!r.ok) throw new Error("HTTP " + r.status);
        return r.json();
      })
      .then(function (data) {
        config = normalise(data);
      })
      .catch(function (err) {
        console.warn(
          "[crop-state] Could not load " +
            CONFIG_URL +
            " (" +
            (err && err.message ? err.message : err) +
            "). Using the embedded fallback catalogue.",
        );
        config = {
          crops: FALLBACK.map(function (c) {
            return {
              id: c.id,
              name: c.name,
              category: c.category,
              status: c.status,
              statusLabel: c.statusLabel,
              agencies: c.agencies.map(function (n) {
                return { name: n };
              }),
              dataset: null,
              eudr: { commodity: !!c.eudr, note: "" },
            };
          }),
          defaultCrop: DEFAULT_CROP,
          source: "fallback",
          updated: null,
        };
      })
      .then(function () {
        resolveInitial();
        notify("init");
      });
    return readyPromise;
  }

  /* back / forward navigation re-resolves the selection from the URL and
     keeps the saved preference in agreement with the history state */
  window.addEventListener("popstate", function () {
    var before = requested;
    var raw = urlCrop();
    var v = raw ? validId(raw) : null;
    invalidParam = raw && !v ? raw : null;
    requested =
      v || readSaved() || (config ? config.defaultCrop : DEFAULT_CROP);
    if (requested !== before) {
      persist(requested);
      notify("history");
    }
  });

  window.CropState = {
    load: load,
    get ready() {
      return !!config;
    },
    get source() {
      return config ? config.source : null;
    },
    get updated() {
      return config ? config.updated : null;
    },
    get crops() {
      return config ? config.crops.slice() : [];
    },
    get requested() {
      return requested;
    },
    get requestedCrop() {
      return cropById(requested);
    },
    get displayed() {
      return config ? displayed() : null;
    },
    get defaultCrop() {
      return config ? config.defaultCrop : DEFAULT_CROP;
    },
    get invalidParam() {
      return invalidParam;
    },
    get storageAvailable() {
      return probeStorage();
    },
    cropById: cropById,
    setRequested: setRequested,
    subscribe: function (fn) {
      if (typeof fn === "function") listeners.push(fn);
      return function unsubscribe() {
        var i = listeners.indexOf(fn);
        if (i > -1) listeners.splice(i, 1);
      };
    },
  };
})();
