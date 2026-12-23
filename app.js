const BIRTHDAY_CONFIG = {
  name: "Mỹ Phương",
  birthYear: 2007,
  wish: "Chúc bạn tuổi mới gặp nhiều điều dịu dàng, có thật nhiều lý do để mỉm cười và sớm biến điều ước hôm nay thành hiện thực!",
};

const pagePath = new URL(".", location.href).pathname;
const storageKey = `hen_sinh_nhat:${pagePath}`;
const byId = (id) => document.getElementById(id);

const card = document.querySelector(".birthday-card");
const countdownView = document.querySelector("birthday-countdown");
const celebrationView = document.querySelector("birthday-celebration");
const gifts = document.querySelector("birthday-gifts");
const bagLink = byId("open-bag");
const wishBag = byId("wish-bag");
const wishList = byId("wish-list");
const lockedDialog = byId("locked-dialog");
const resetBag = byId("reset-bag");
const resetDialog = byId("reset-dialog");
const wishKeys = BirthdayGifts.wishes.map((_, index) => `${storageKey}:wish:${index}`);
const repeatKey = `${storageKey}:repeats`;
const privacyNote = byId("privacy-note");


let currentView = "";
let activeCelebration = "";

function birthdayAt(now) {
  const vietnamYear = new Date(now.getTime() + 7 * 3600000).getUTCFullYear();
  const year = now.getTime() >= Date.UTC(vietnamYear, 11, 25, -7) ? vietnamYear + 1 : vietnamYear;
  const key = year + "-12-24";
  const target = new Date(key + "T00:00:00+07:00");
  return { key, target, age: year - BIRTHDAY_CONFIG.birthYear, label: "24.12." + year };
}

function updateCakeAge(age) {
  const cake = card.querySelector(".birthday-cake");
  const candleRow = cake.querySelector(".cake-candles");
  if (candleRow.dataset.ageKey === String(age)) return;
  candleRow.dataset.ageKey = String(age);
  const ageText = String(age).padStart(2, "0").slice(-3);
  candleRow.replaceChildren();
  ageText.split("").forEach((digit) => {
    const candle = document.createElement("span");
    candle.className = "cake-candle";
    candle.innerHTML = '<span class="candle-flame"></span><span class="candle-gem">♥</span><span class="candle-digit"></span>';
    candle.querySelector(".candle-digit").textContent = digit;
    candleRow.append(candle);
  });
  cake.setAttribute("aria-label", `Chiếc bánh sinh nhật, tuổi ${age}`);
}

function updateOccasion(component, key, label) {
  const date = component.querySelector("time");
  date.dateTime = key;
  date.textContent = label;
}

class BirthdayCountdown extends HTMLElement {
  connectedCallback() {
    this.values = [...this.querySelectorAll(".countdown-value")];
  }

  updateBirthday(key, label, name) {
    updateOccasion(this, key, label);
    this.querySelector(".intro").textContent = `${name} ơi, cùng đếm ngược đến ngày thổi nến nhé!`;
  }

  tick(milliseconds) {
    const seconds = Math.ceil(milliseconds / 1000);
    const remaining = [Math.floor(seconds / 86400), Math.floor(seconds / 3600) % 24,
      Math.floor(seconds / 60) % 60, seconds % 60];

    this.values.forEach((element, index) => {
      const value = String(remaining[index]).padStart(2, "0");
      if (element.textContent !== value) {
        element.textContent = value;
        element.toggleAttribute("data-long", value.length > 3);
      }
    });
  }
}

class BirthdayCelebration extends HTMLElement {
  #burstAtPointer = (event) => {
    if (event.detail > 0 && !this.hidden) {
      addFirework?.({ x: event.clientX, y: event.clientY });
    }
  };

  connectedCallback() {
    this.gifts = this.querySelector("birthday-gifts");
    document.addEventListener("click", this.#burstAtPointer);
  }

  updateBirthday(key, label, name) {
    updateOccasion(this, key, label);
    this.querySelector(".intro").textContent = `${name} ơi! ${BIRTHDAY_CONFIG.wish}`;
  }

  setActive(active) {
    if (active) {
      this.gifts.start();
      playCelebration();
    } else {
      this.gifts.stop();
      clearCelebration();
    }
  }

  disconnectedCallback() {
    document.removeEventListener("click", this.#burstAtPointer);
    this.gifts.stop();
    clearCelebration();
  }
}

function updateBag() {
  const count = gifts.collected.size;
  const total = BirthdayGifts.wishes.length;
  byId("bag-count").textContent = `${count}/${total}`;
  resetBag.disabled = count === 0;
  if (resetBag.disabled && resetDialog.open) resetDialog.close();
  if (wishBag.hidden) return;

  byId("wish-progress").max = total;
  byId("wish-progress").value = count;
  byId("collection-count").textContent = `Đã thu thập ${count}/${total}`;
  const entries = document.createDocumentFragment();
  for (const text of gifts.collected) {
    const note = document.createElement("li");
    note.className = "collected-wish";
    note.textContent = text;
    entries.append(note);
  }

  const template = byId("locked-wish-template");
  for (let index = count; index < total; index += 1) {
    const slot = document.createElement("li");
    const button = template.content.firstElementChild.cloneNode(true);
    button.setAttribute("aria-label", `Lời chúc ${index + 1} chưa mở khóa`);
    slot.append(button);
    entries.append(slot);
  }
  wishList.replaceChildren(entries);
}

// Each unlock has its own key so other tabs can add wishes independently.
function restoreWishes() {
  try {
    const saved = wishKeys.map((key, index) => ({
      text: BirthdayGifts.wishes[index],
      opened: Number(localStorage.getItem(key)),
    }));
    saved.sort((a, b) => a.opened - b.opened);
    for (const wish of saved) {
      if (wish.opened > 0) gifts.collected.add(wish.text);
    }
    const repeats = Number(localStorage.getItem(repeatKey));
    gifts.repeatCount = repeats === 1 || repeats === 2 ? repeats : 0;
  } catch {
    // In-memory collection still works when storage is blocked.
  }
  updateBag();
}

gifts.addEventListener("wish-repeated", () => {
  try {
    localStorage.setItem(repeatKey, String(gifts.repeatCount));
  } catch {
    // Keep counting in memory when storage is blocked.
  }
});

gifts.addEventListener("wish-collected", ({ detail: text }) => {
  const index = BirthdayGifts.wishes.indexOf(text);
  try {
    localStorage.setItem(wishKeys[index], String(Date.now()));
    localStorage.removeItem(repeatKey);
  } catch {
    privacyNote.textContent = "Trình duyệt chỉ giữ túi lời chúc cho lần mở trang này.";
  }
  updateBag();
});

window.addEventListener("storage", event => {
  if (event.key !== null && event.key !== repeatKey && !wishKeys.includes(event.key)) return;
  if (event.newValue === null && event.key !== repeatKey) gifts.resetCollection();
  restoreWishes();
});

resetBag.addEventListener("click", () => resetDialog.showModal());
byId("cancel-reset").addEventListener("click", () => resetDialog.close());
byId("confirm-reset").addEventListener("click", () => {
  resetDialog.close();
  try {
    for (const key of wishKeys) localStorage.removeItem(key);
    localStorage.removeItem(repeatKey);
  } catch {
    privacyNote.textContent = "Trình duyệt chỉ giữ thay đổi của túi cho lần mở trang này.";
  }
  gifts.resetCollection();
  updateBag();
  wishBag.querySelector(".back-home").focus({ preventScroll: true });
});

wishList.addEventListener("click", event => {
  if (event.target.closest(".locked-wish")) lockedDialog.showModal();
});
byId("close-locked").addEventListener("click", () => lockedDialog.close());

function focusActiveHeading() {
  const view = [wishBag, countdownView, celebrationView].find(element => !element.hidden);
  view?.querySelector("h1").focus({ preventScroll: true });
}

function render() {
  const now = new Date();
  const { key, target, age, label } = birthdayAt(now);
  const reached = now >= target;
  const onBagPage = location.hash === "#tui";
  const isCelebrating = reached && !onBagPage;
  const view = JSON.stringify([key, reached, onBagPage]);

  if (view !== currentView) {
    currentView = view;
    const focusedElement = document.activeElement;

    card.hidden = onBagPage;
    wishBag.hidden = !onBagPage;
    bagLink.hidden = onBagPage;
    if (!bagLink.hidden) {
      if (isCelebrating) byId("gift-hint").before(bagLink);
      else card.after(bagLink);
    }
    document.title = onBagPage ? "Túi lời chúc · Mỹ Phương" : "Sinh nhật Mỹ Phương";
    if (onBagPage) {
      updateBag();
      byId("locked-help").textContent = reached
        ? "Quay lại trang chính và chạm vào một bó hoa hoặc hộp quà đang rơi để mở khóa thêm lời chúc."
        : "Đến ngày sinh nhật, hãy quay lại trang chính và chạm vào hoa hoặc quà đang rơi để mở khóa lời chúc.";
    }
    if (!reached && !onBagPage) countdownView.updateBirthday(key, label, BIRTHDAY_CONFIG.name);
    if (isCelebrating) celebrationView.updateBirthday(key, label, BIRTHDAY_CONFIG.name);
    countdownView.hidden = reached || onBagPage;
    celebrationView.hidden = !isCelebrating;
    card.classList.toggle("is-celebrating", isCelebrating);
    const celebration = isCelebrating ? key : "";
    if (celebration !== activeCelebration) {
      activeCelebration = celebration;
      celebrationView.setActive(Boolean(celebration));
      byId("birthday-status").textContent = celebration ? "Đã đến giờ chúc mừng sinh nhật!" : "";
    }
    if (focusedElement?.closest("[hidden]")) focusActiveHeading();
  }

  updateCakeAge(age);
  if (!countdownView.hidden) countdownView.tick(target - now);
}

const canvas = byId("celebration-canvas");
const context = canvas.getContext("2d");
const colors = ["#e54394", "#6c69f0", "#55a6ff", "#f895c3", "#f4b643", "#a24fde"];
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const random = (max) => Math.random() * max;
const randomColor = () => colors[Math.floor(random(colors.length))];
let animationFrame = 0;
let celebrationActive = false;
let addFirework;

function clearCelebration() {
  celebrationActive = false;
  cancelAnimationFrame(animationFrame);
  animationFrame = 0;
  addFirework = null;
  if (!context) return;
  context.resetTransform();
  context.clearRect(0, 0, canvas.width, canvas.height);
}

function playCelebration() {
  if (!context) return;
  clearCelebration();
  celebrationActive = true;
  if (document.hidden) return;

  const width = window.innerWidth;
  const height = window.innerHeight;
  const scale = Math.min(window.devicePixelRatio || 1, 2);
  const motionScale = reducedMotion.matches ? .45 : 1;
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  context.setTransform(scale, 0, 0, scale, 0, 0);
  context.lineWidth = 1.8;
  context.lineCap = "round";

  const fireworkLifetime = 2.15;
  const sparkCount = width < 600 ? 32 : 44;
  let isLeft = Math.random() < .5;
  let elapsed = 0;
  let nextFirework = 1.15;

  function makeFirework(start, point) {
    const x = point ? Math.max(0, Math.min(width, point.x)) : width * ((isLeft ? .13 : .66) + random(.21));
    const y = point ? Math.max(0, Math.min(height, point.y)) : height * (.12 + random(.30));
    const color = randomColor();
    if (!point) isLeft = !isLeft;
    const sparks = Array.from({ length: sparkCount }, (_, index) => {
      const angle = (index + random(.85)) / sparkCount * Math.PI * 2;
      const speed = 30 + random(Math.min(width * .24, 145));
      return { dx: Math.cos(angle) * speed, dy: Math.sin(angle) * speed,
        color: index % 4 ? color : randomColor() };
    });
    return { x, y, start, sparks };
  }

  function makeFallingPiece(shape, y) {
    return {
      shape, y, x: random(width), size: 3 + random(5), speed: 29 + random(71),
      sway: 10 + random(20), spin: random(3) - 1.5, angle: random(Math.PI * 2), color: randomColor(),
    };
  }

  const fireworks = [makeFirework(-.62), makeFirework(0)];
  const fallingPieces = Array.from({ length: width < 600 ? 36 : 74 }, (_, index) => {
    const shape = index % 7 === 0 ? "flower" : index % 3 === 0 ? "petal" : "paper";
    return makeFallingPiece(shape, random(height));
  });

  function draw(step) {
    context.clearRect(0, 0, width, height);
    for (const firework of fireworks) {
      const age = elapsed - firework.start;
      const tailAge = Math.max(0, age - .09);
      const distance = age / (1 + .32 * age);
      const tailDistance = tailAge / (1 + .32 * tailAge);
      const gravity = 24 * age ** 2;
      const tailGravity = 24 * tailAge ** 2;
      context.globalAlpha = Math.min(age * 6, .95, (fireworkLifetime - age) * .95);
      for (const spark of firework.sparks) {
        context.strokeStyle = spark.color;
        context.beginPath();
        context.moveTo(firework.x + spark.dx * tailDistance, firework.y + spark.dy * tailDistance + tailGravity);
        context.lineTo(firework.x + spark.dx * distance, firework.y + spark.dy * distance + gravity);
        context.stroke();
      }
    }

    context.globalAlpha = .85;
    for (const piece of fallingPieces) {
      piece.y += piece.speed * step;
      piece.angle += piece.spin * step;
      if (piece.y > height + 14) {
        Object.assign(piece, makeFallingPiece(piece.shape, -14 - random(height * .05)));
      }
      const x = piece.x + Math.sin(piece.y * .025 + piece.angle) * piece.sway;
      context.save();
      context.translate(x, piece.y);
      context.rotate(piece.angle);
      context.fillStyle = piece.color;
      if (piece.shape === "flower") {
        for (let petal = 0; petal < 5; petal += 1) {
          context.beginPath();
          context.ellipse(0, -piece.size * .6, piece.size * .42, piece.size * .65, 0, 0, Math.PI * 2);
          context.fill();
          context.rotate(Math.PI * .4);
        }
        context.fillStyle = "#ffe5a3";
        context.beginPath();
        context.arc(0, 0, piece.size * .26, 0, Math.PI * 2);
        context.fill();
      } else if (piece.shape === "petal") {
        context.beginPath();
        context.ellipse(0, 0, piece.size * .46, piece.size, 0, 0, Math.PI * 2);
        context.fill();
      } else {
        context.fillRect(-piece.size / 2, -piece.size / 2, piece.size, piece.size * .6);
      }
      context.restore();
    }
    context.globalAlpha = 1;
  }

  addFirework = (point) => {
    if (fireworks.length >= 6) {
      if (!point) return;
      fireworks.shift();
    }
    fireworks.push(makeFirework(elapsed, point));
  };

  let previousTime = performance.now();
  function frame(time) {
    const step = Math.min(.05, Math.max(0, (time - previousTime) / 1000)) * motionScale;
    previousTime = time;
    elapsed += step;
    while (fireworks.length && elapsed - fireworks[0].start >= fireworkLifetime) {
      fireworks.shift();
    }
    if (elapsed >= nextFirework) {
      addFirework();
      nextFirework = elapsed + .85 + random(.65);
    }
    draw(step);
    animationFrame = requestAnimationFrame(frame);
  }
  draw(0);
  animationFrame = requestAnimationFrame(frame);
}

function refreshCelebration() {
  if (celebrationActive) playCelebration();
}

window.addEventListener("resize", refreshCelebration);
reducedMotion.addEventListener("change", refreshCelebration);
document.addEventListener("visibilitychange", refreshCelebration);

customElements.define("birthday-countdown", BirthdayCountdown);
customElements.define("birthday-celebration", BirthdayCelebration);
restoreWishes();
window.addEventListener("hashchange", () => {
  if (resetDialog.open) resetDialog.close();
  if (lockedDialog.open) lockedDialog.close();
  render();
  window.scrollTo(0, 0);
  focusActiveHeading();
});
render();
setInterval(render, 250);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) render();
});
