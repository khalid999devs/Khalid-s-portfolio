// What stands beside the story of a project. `slide` is a part of the file name
// of one of its own slides, `number` is shown while the text still says `says`.
const PICKS = {
  21: { slide: 'f24a8c7c', number: '425' },
  19: { slide: '1c2c6937', number: '5,251' },
  17: { slide: 'f162699f', number: 'under 50 ms', says: 'under 50' },
  16: { slide: '30a91eaa', number: '250' },
  18: { slide: '0060f6d1', number: '160' },
  15: { slide: 'c3c3d553' },
  13: { slide: 'c6e2e2b7' },
  12: { slide: 'c1d3b70b' },
  6: { slide: '3af1642d' },
};

// These come last: a board of Chessilive with a claim nobody could prove, the
// old covers of Golden Dot, SkillShikho, Agrologer, Banglish AI and SnackRoute,
// and the slides of TieProof and GiftPool that repeat their cover and their film.
const LAST =
  /5211fb4ee4cfe5be97c06350798b571e|1763670912290|b851a06393dd7d13504f19508dbbe9b6|4e9313882edfa28f81cade284800dfa4|ffbdabb957f5206dda569da6269e65b6|a92fc54edf3d66ccca25f39b868e7917|9cbff86f8a5261de8702153362082824|570cc2d79bc9afed344a888aa08f50bd/;
export const inOrder = (slides) => [...slides].sort((a, b) => LAST.test(a.url) - LAST.test(b.url));

// A phone recording inside a wide black film. Only the phone is worth seeing.
const UPRIGHT = /ba4fd15550ca920bee2846c80765321c/;
export const uprightOf = (url) => (UPRIGHT.test(url) ? 0.463 : 0);

/** The slide for the hard part. Another one steps in when the chosen one is gone. */
export const slideOf = (id, slides) =>
  slides.find(({ url }) => PICKS[id] && url.includes(PICKS[id].slide)) || slides[1];

/** The measured number, or '' when the text has no clear one. */
export const numberOf = (id, text) => {
  const { number = '', says = number } = PICKS[id] || {};
  return says && new RegExp(`(^|\\D)${says}(?![\\d,]*\\d)`).test(text) ? number : '';
};
