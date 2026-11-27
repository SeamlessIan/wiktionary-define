const radios = document.querySelectorAll('input[name="trigger"]');
const avoid = document.getElementById('avoid');
const saved = document.getElementById('saved');

function flash() {
  saved.style.opacity = 1;
  setTimeout(() => { saved.style.opacity = 0; }, 1200);
}

chrome.storage.sync.get({ trigger: 'dblclick', avoidMiniMenu: true }).then((s) => {
  radios.forEach((r) => { r.checked = r.value === s.trigger; });
  avoid.checked = s.avoidMiniMenu;
});

radios.forEach((r) =>
  r.addEventListener('change', () => chrome.storage.sync.set({ trigger: r.value }).then(flash))
);
avoid.addEventListener('change', () =>
  chrome.storage.sync.set({ avoidMiniMenu: avoid.checked }).then(flash)
);
