// The mast and its halo are the only parts that need to clear the cards.
// Bounds are fractions of the original artwork, from its upper left.
const landscapes = {
  wide: { ratio: 2160 / 1050, x: .82, top: .32, bottom: .54 },
  phone: { ratio: 780 / 1328, x: .77, top: .61, bottom: .74 },
};

export function landscapeFits(area, cards, variant) {
  const art = landscapes[variant];
  // Mirror background-size: contain and background-position: right bottom.
  const width = Math.min(area.width, area.height * art.ratio);
  const height = width / art.ratio;
  const x = area.right - width * (1 - art.x);
  const top = area.bottom - height * (1 - art.top);
  const bottom = area.bottom - height * (1 - art.bottom);
  const clearance = Math.max(18, height * .05);
  return cards.every(card => card.right < x - clearance || card.left > x + clearance
    || card.bottom < top || card.top > bottom);
}

export function installLandscape(main, chooser, grid) {
  const phone = window.matchMedia('(max-width: 700px)');
  const observer = new ResizeObserver(() => {
    const variant = phone.matches ? 'phone' : 'wide';
    const fits = chooser.clientHeight > 0 && chooser.scrollHeight <= chooser.clientHeight + 1
      && landscapeFits(main.getBoundingClientRect(),
        Array.from(grid.children, card => card.getBoundingClientRect()), variant);
    main.dataset.landscape = fits ? variant : '';
  });
  observer.observe(main, { box: 'border-box' });
  observer.observe(chooser);
  observer.observe(grid);
}
