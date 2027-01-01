// Draws the picture a chat shows for a post, a project or a thing in the lab that
// is newer than the last build of the site. The host has no image library, and this browser has
// everything else: the owner is here whenever something changes. The server says
// what is missing, so a picture that failed is made the next time.
import axios from 'axios';

const SHARE = '/api/share';
const WRITES = /^(?:post|put|patch|delete)$/i;
const CONTENT = /\/api\/(?:posts|projects|lab)\b/;
// Somebody who is writing saves again and again.
const PATIENCE_MS = 2500;
const QUIETLY = { quiet: true };

const toFile = (canvas, quality) => new Promise((done) => canvas.toBlob(done, 'image/jpeg', quality));

const loaded = async (svg) => {
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    return image;
  } finally {
    URL.revokeObjectURL(url);
  }
};

const parts = () => Promise.all([import('../../share/card'), import('../../share/letters.json')]);

/** The same picture as in scripts/share.mjs. `wanted`: { kind, title, line }. `cover`: something a canvas can draw, or null. */
export const drawOn = async (canvas, wanted, cover) => {
  const [{ card, drawingOf, HEIGHT, WIDTH }, { default: letters }] = await parts();
  const { svg, spots } = card(letters, { ...drawingOf(letters, { ...wanted, cover }), pictures: cover ? [cover] : [] });
  const ground = await loaded(svg);

  Object.assign(canvas, { width: WIDTH, height: HEIGHT });
  const context = canvas.getContext('2d');
  context.imageSmoothingQuality = 'high';
  context.drawImage(ground, 0, 0, WIDTH, HEIGHT);
  spots.forEach(({ x, y, width, height }) => {
    context.drawImage(cover, x, y, width, height);
    context.strokeStyle = 'rgb(255 255 255 / 0.28)';
    context.strokeRect(x + 0.5, y + 0.5, width - 1, height - 1);
  });
};

const paint = async (wanted, cover) => {
  const canvas = document.createElement('canvas');
  await drawOn(canvas, wanted, cover);
  const [{ MOST_BYTES }] = await parts();
  for (const quality of [0.88, 0.8, 0.7, 0.55]) {
    const file = await toFile(canvas, quality);
    if (file && file.size <= MOST_BYTES) return file;
  }
  return null;
};

const drawMissing = async () => {
  const { data } = await axios.get(SHARE, QUIETLY);
  for (const wanted of data.result) {
    const at = `${SHARE}/${encodeURIComponent(wanted.name)}`;
    let cover = null;
    try {
      cover = wanted.cover
        ? await createImageBitmap((await axios.get(`${at}/cover`, { ...QUIETLY, responseType: 'blob' })).data)
        : null;
      const file = await paint(wanted, cover);
      if (file) await axios.put(at, file, { ...QUIETLY, headers: { 'Content-Type': 'image/jpeg' } });
    } catch (error) {
      console.warn(`No share picture for ${wanted.title}`, error);
    } finally {
      cover?.close();
    }
  }
};

/** Looks after the pictures while the panel is open. Returns the way to stop. */
export const keepSharePictures = () => {
  let timer;
  let drawing = Promise.resolve();
  const soon = () => {
    clearTimeout(timer);
    // Without them the page falls back to its cover, so nobody has to be told.
    timer = setTimeout(() => (drawing = drawing.then(drawMissing).catch(() => {})), PATIENCE_MS);
  };
  const listener = axios.interceptors.response.use((answer) => {
    if (WRITES.test(answer.config.method) && CONTENT.test(answer.config.url)) soon();
    return answer;
  });
  soon();
  return () => {
    clearTimeout(timer);
    axios.interceptors.response.eject(listener);
  };
};
