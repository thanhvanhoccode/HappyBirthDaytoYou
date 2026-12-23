class BirthdayGifts extends HTMLElement {
  static wishes = [
"Chúc bạn luôn đủ xinh mọi lúc, ảnh mới đủ ngầu, giấc ngủ đủ lâu.",
"Tuổi mới ăn no, chóng lớn, học giỏi.",
"Mong năm nay đơn thuốc duy nhất bạn phải nhớ cho mình chỉ gồm hai món: ăn đúng bữa và ngủ đủ giấc.",
"Chúc bạn nắm bài nhanh hơn tốc độ giảng viên lướt slide và thi môn nào 9+ môn đó.",
"Hoa xinh có thể tàn nhưng nhan sắc bạn thì đẹp mãi không tan.",
"Mong cả năm ra đường gặp đèn xanh, đi mưa có dù, đi nắng thì trời râm, đi đêm luôn tỉnh.",
"Chúc những người xung quanh luôn đối xử tốt với bạn (như t).",
"Chúc cho những ước mơ của bạn sẽ hoá thành sự thật trong ngày sớm nhất.",
"Mệt mỏi, thiếu giấc, thất vọng là những thứ cook khỏi cuộc đời bạn.",
"Mong lòng bạn lúc nào cũng tươi mới như nắng đầu Xuân.",
"Mong ngày bận rộn vẫn vô tư, rực rỡ như kỳ nghỉ mùa Hạ.",
"Mong tối muộn sau giờ học luôn mát lành, dễ thở như gió mùa Thu.",
"Mong áp lực có ghé qua cũng tan nhẹ như tuyết mùa Đông.",
"Chúc ví tiền lúc nào cũng dày hơn giáo trình."
  ];

  #gifts = new Map();
  #wishCard;
  collected = new Set();
  repeatCount = 0;
  #replayPool = [];
  #lastWish = "";
  #sequence = 0;
  #running = false;
  #spawnTimer;
  #announcement;
  #reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  #resizeObserver = new ResizeObserver(() => {
    if (this.clientWidth < 120 || this.clientHeight < 120) return;
    for (const [button, gift] of this.#gifts) {
      gift.animation.effect.setKeyframes(this.#giftPath(button, gift).frames);
    }
    this.#positionWish();
    if (this.#running && this.#gifts.size === 0) this.#seedGifts();
  });

  connectedCallback() {
    if (this.#announcement) return;
    this.#announcement = document.createElement("span");
    this.#announcement.className = "visually-hidden";
    this.#announcement.setAttribute("role", "status");
    this.append(this.#announcement);
  }

  disconnectedCallback() {
    this.stop();
  }

  start() {
    if (this.#running) return;
    this.#running = true;
    this.#sequence = 0;
    this.#seedGifts();
    this.#resizeObserver.observe(this);
    document.addEventListener("visibilitychange", this.#syncPlayback);
    this.#reducedMotion.addEventListener("change", this.#syncPlayback);
    this.#syncPlayback();
  }

  stop() {
    if (!this.#running) return;
    this.#running = false;
    this.#resizeObserver.disconnect();
    document.removeEventListener("visibilitychange", this.#syncPlayback);
    this.#reducedMotion.removeEventListener("change", this.#syncPlayback);
    clearInterval(this.#spawnTimer);
    for (const button of this.#gifts.keys()) this.#removeGift(button);
    this.#removeWish();
    this.#announcement.textContent = "";
  }

  #syncPlayback = () => {
    if (!this.#running) return;
    clearInterval(this.#spawnTimer);
    for (const button of this.#gifts.keys()) this.#updateMotion(button);
    if (!document.hidden) {
      if (!this.#gifts.size) this.#seedGifts();
      this.#spawnTimer = setInterval(() => this.#spawnGift(), 1600);
    }
  };

  #updateMotion(button) {
    const gift = this.#gifts.get(button);
    if (!gift) return;
    if (this.#reducedMotion.matches) {
      gift.rocking?.cancel();
      gift.rocking = null;
    } else if (!gift.rocking) {
      const tilt = gift.kind === "bouquet" ? 8 : -6;
      gift.rocking = button.querySelector(".gift-art").animate(
        [{ rotate: `${-tilt}deg` }, { rotate: `${tilt}deg` }],
        { duration: 850 + Math.random() * 450, easing: "ease-in-out", direction: "alternate", iterations: Infinity }
      );
    }
    if (document.hidden || document.activeElement === button) {
      gift.animation.pause();
      gift.rocking?.pause();
    } else {
      gift.animation.play();
      gift.rocking?.play();
    }
  }

  #capacity() {
    return this.clientWidth >= 450 ? 6 : 4;
  }

  #seedGifts() {
    const capacity = this.#capacity();
    for (let index = 0; index < capacity; index += 1) {
      const pair = Math.floor(index / 2);
      const band = index % 2 ? capacity - 1 - pair : pair;
      this.#spawnGift(10 + band * this.clientHeight * .68 / capacity + Math.random() * 10);
    }
  }

  #spawnGift(start = 10) {
    const width = this.clientWidth;
    const height = this.clientHeight;
    const capacity = this.#capacity();
    if (width < 120 || height < 120 || this.#gifts.size >= capacity) return;

    const index = this.#sequence;
    this.#sequence += 1;
    const kind = index % 2 ? "present" : "bouquet";
    const palette = ["rose", "blue", "lilac", "gold"];
    const sizes = [48, 62, 53, 71, 58];
    const color = palette[(index + Math.floor(index / palette.length)) % palette.length];
    const size = sizes[index % sizes.length];
    const gift = { size, lane: (index % capacity + .5) / capacity, start: start / height, kind };

    const button = document.createElement("button");
    button.className = "falling-gift";
    button.type = "button";
    button.dataset.kind = kind;
    button.dataset.color = color;
    button.style.setProperty("--gift-size", `${size}px`);
    button.style.top = "0";
    button.setAttribute("aria-label", kind === "present"
      ? "Mở lời chúc trong hộp quà" : "Mở lời chúc trong bó hoa");

    const art = document.createElement("span");
    art.className = "gift-art";
    art.setAttribute("aria-hidden", "true");
    const ribbon = document.createElement("span");
    ribbon.className = "gift-ribbon";
    const bloom = document.createElement("span");
    bloom.className = "gift-bloom";
    art.append(ribbon, bloom);
    button.append(art);
    this.append(button);

    const speed = this.#reducedMotion.matches ? 15 : 22 + Math.random() * 10;
    const { frames, distance } = this.#giftPath(button, gift);
    const animation = button.animate(frames, { duration: Math.max(2200, distance / speed * 1000), fill: "both" });
    gift.animation = animation;
    this.#gifts.set(button, gift);
    animation.onfinish = () => this.#removeGift(button);
    this.#updateMotion(button);
    button.addEventListener("focus", () => this.#updateMotion(button));
    button.addEventListener("blur", () => queueMicrotask(() => this.#updateMotion(button)));
    button.addEventListener("click", (event) => this.#revealWish(button, event.detail === 0));
  }

  #giftPath(button, { size, lane, start, kind }) {
    const width = this.clientWidth;
    const height = this.clientHeight;
    const x = Math.max(8, Math.min(width - size - 8, lane * width - size / 2));
    const end = height - size - 8;
    const y = Math.min(start * height, end - 24);
    const sway = Math.min(11, x - 3, width - x - size - 3) * (kind === "present" ? 1 : -1);
    const distance = end - y;
    button.style.left = `${x}px`;
    return {
      distance,
      frames: [
        { transform: `translate(0, ${y}px)` },
        { transform: `translate(${sway}px, ${y + distance * .5}px)` },
        { transform: `translate(0, ${end}px)` },
      ],
    };
  }

  #removeGift(button) {
    const gift = this.#gifts.get(button);
    gift?.animation.cancel();
    gift?.rocking?.cancel();
    this.#gifts.delete(button);
    button.remove();
  }

  resetCollection() {
    this.collected.clear();
    this.repeatCount = 0;
    this.#replayPool = [];
    this.#lastWish = "";
    this.#removeWish();
    this.#announcement.textContent = "";
  }

  #nextWish() {
    const wishes = BirthdayGifts.wishes;
    if (this.collected.size < wishes.length) {
      // Hoa và quà dùng chung bộ đếm để không trùng quá hai lượt liên tiếp.
      const pool = this.repeatCount >= 2
        ? wishes.filter(wish => !this.collected.has(wish))
        : wishes.filter(wish => wish !== this.#lastWish);
      this.#lastWish = pool[Math.floor(Math.random() * pool.length)];
      if (this.collected.has(this.#lastWish)) {
        this.repeatCount += 1;
        this.dispatchEvent(new CustomEvent("wish-repeated"));
      } else {
        this.repeatCount = 0;
        this.collected.add(this.#lastWish);
        this.dispatchEvent(new CustomEvent("wish-collected", { detail: this.#lastWish }));
      }
      return this.#lastWish;
    }

    // Once the bag is full, keep opening gifts in randomized rounds.
    if (!this.#replayPool.length) this.#replayPool = [...wishes];
    let pick = Math.floor(Math.random() * this.#replayPool.length);
    if (this.#replayPool[pick] === this.#lastWish) pick = (pick + 1) % this.#replayPool.length;
    [this.#lastWish] = this.#replayPool.splice(pick, 1);
    return this.#lastWish;
  }

  #revealWish(button, fromKeyboard) {
    const restoreFocus = fromKeyboard && document.activeElement === button;
    const layer = this.getBoundingClientRect();
    const gift = button.getBoundingClientRect();
    this.#removeWish();
    const wish = document.createElement("p");
    wish.className = "falling-wish";
    wish.dataset.color = button.dataset.color;
    wish.textContent = this.#nextWish();

    button.before(wish);
    this.#removeGift(button);
    const card = {
      wish,
      x: (gift.left - layer.left + gift.width / 2) / layer.width,
      y: (gift.top - layer.top + gift.height / 2) / layer.height,
    };
    this.#wishCard = card;
    this.#positionWish();

    if (restoreFocus) {
      wish.tabIndex = -1;
      wish.focus({ preventScroll: true });
    } else {
      this.#announcement.textContent = wish.textContent;
    }

    const remove = () => {
      if (this.#wishCard === card) this.#removeWish();
    };
    card.expiration = setTimeout(() => {
      if (document.activeElement === wish) {
        wish.addEventListener("blur", remove, { once: true });
      } else {
        remove();
      }
    }, 7500);
    if (this.#gifts.size < 2) this.#spawnGift();
  }

  #positionWish() {
    if (!this.#wishCard) return;
    const { wish, x, y } = this.#wishCard;
    const left = x * this.clientWidth - wish.offsetWidth / 2;
    const top = y * this.clientHeight - wish.offsetHeight / 2;
    wish.style.left = `${Math.max(10, Math.min(this.clientWidth - wish.offsetWidth - 10, left))}px`;
    wish.style.top = `${Math.max(10, Math.min(this.clientHeight - wish.offsetHeight - 10, top))}px`;
  }

  #removeWish() {
    if (!this.#wishCard) return;
    const { wish, expiration } = this.#wishCard;
    this.#wishCard = undefined;
    clearTimeout(expiration);
    wish.remove();
  }
}

customElements.define("birthday-gifts", BirthdayGifts);
