import { Fragment } from 'react';
import PropTypes from 'prop-types';
import { Link, useLocation } from 'react-router-dom';
import { isUpwork } from '../../config';
import { reqFileWrapper } from '../../axios/requests';
import { outside } from '../Contact/contact';
import Picture from '../Squares/Picture';
import Code from './Code';
import Video from './Video';
import { frameOf, postPicture } from './pictures';
import { useGoToPart } from './useGoToPart';
import './blocks.css';

const PLAIN = {
  p: 'p', h2: 'h2', h3: 'h3', ul: 'ul', ol: 'ol', li: 'li', strong: 'strong', b: 'strong', em: 'em', i: 'em',
  u: 'u', s: 's', code: 'code', blockquote: 'blockquote',
};
const OWN_SITE = /^https?:\/\/(?:www\.)?khalidahammed\.com(?=[/?#]|$)/i;
const MAIL = /^mailto:[^\s<>]+$/i;

const Anchor = ({ href, children, className = 'story-link' }) => {
  const { pathname } = useLocation();
  const go = useGoToPart();
  const web = outside(href);
  if (web && OWN_SITE.test(web)) {
    const path = web.replace(OWN_SITE, '') || '/';
    const [page, part] = path.split('#');
    // The router would change the address and leave the page where it is.
    if (part && page === pathname) return <a href={`#${part}`} onClick={(event) => go(event, part)} className={className}>{children}</a>;
    return <Link to={path} className={className}>{children}</Link>;
  }
  if (web) return <a href={web} target='_blank' rel='noopener noreferrer' className={className}>{children}</a>;
  if (!isUpwork && MAIL.test(href || '')) return <a href={href} className={className}>{children}</a>;
  return children;
};
Anchor.propTypes = { href: PropTypes.string, children: PropTypes.node, className: PropTypes.string };

// Only known tags are drawn, and nothing from the API is run.
const drawn = (node, key) => {
  if (typeof node === 'string') return node;
  if (node.tag === 'br') return <br key={key} />;
  const children = node.children.map(drawn);
  if (node.tag === 'a') return <Anchor key={key} href={node.href}>{children}</Anchor>;
  const Tag = PLAIN[node.tag];
  if (node.tag === 'li' && node.done !== undefined) {
    return (
      <li key={key} data-done={node.done}>
        <input type='checkbox' checked={node.done} disabled readOnly aria-label={node.done ? 'Done' : 'Not done'} />
        {children}
      </li>
    );
  }
  if (node.kind === 'todo') return <ul key={key} className='post-todo'>{children}</ul>;
  return Tag ? <Tag key={key} id={node.id} tabIndex={node.id ? -1 : undefined}>{children}</Tag> : children;
};

/** A picture that opens over the whole screen. */
export const Zoom = ({ picture, sizes, onOpen, eager = false, className = '' }) => (
  <a
    href={reqFileWrapper(picture.url)}
    aria-label={`${picture.alt || 'A picture'}. Open it large`}
    aria-haspopup='dialog'
    className={`block cursor-zoom-in ${className}`}
    onClick={(event) => {
      if (event.metaKey || event.ctrlKey || event.shiftKey) return;
      event.preventDefault();
      onOpen(picture, event.currentTarget);
    }}
  >
    <Picture {...postPicture(picture, sizes)} alt={picture.alt || ''} eager={eager} className='w-full' style={frameOf(picture)} />
  </a>
);
Zoom.propTypes = {
  picture: PropTypes.object.isRequired,
  sizes: PropTypes.string.isRequired,
  onOpen: PropTypes.func.isRequired,
  eager: PropTypes.bool,
  className: PropTypes.string,
};

const Figure = ({ picture, wide, onOpen }) => {
  const high = picture.height > picture.width && !wide;
  return (
    <figure className={`post-figure ${high ? 'is-high' : ''} ${wide ? 'is-wide' : ''}`}>
      <Zoom picture={picture} sizes={high ? '(min-width: 768px) 30rem, 92vw' : wide ? '92vw' : '(min-width: 768px) 60vw, 92vw'} onOpen={onOpen} />
      {picture.caption && <figcaption>{picture.caption}</figcaption>}
    </figure>
  );
};
Figure.propTypes = { picture: PropTypes.object.isRequired, wide: PropTypes.bool, onOpen: PropTypes.func.isRequired };

/** Pictures side by side, all as high as each other. */
const Pictures = ({ pictures, onOpen }) => (
  <div className='post-pictures'>
    {pictures.map((picture) => (
      <figure key={picture.url} style={{ '--ratio': picture.width && picture.height ? picture.width / picture.height : 1.5 }}>
        <Zoom picture={picture} sizes='(min-width: 640px) 32vw, 92vw' onOpen={onOpen} />
        {picture.caption && <figcaption>{picture.caption}</figcaption>}
      </figure>
    ))}
  </div>
);
Pictures.propTypes = { pictures: PropTypes.array.isRequired, onOpen: PropTypes.func.isRequired };

/** Reachable with the keys, because a wide table moves sideways. */
const Table = ({ rows, head }) => {
  const [first, ...others] = rows;
  const cells = (row, Cell) => <tr>{row.map((cell, i) => <Cell key={i}>{cell.children.map(drawn)}</Cell>)}</tr>;
  return (
    <div className='post-table' tabIndex={0} role='group' aria-label='Table'>
      <table>
        {head && <thead>{cells(first, 'th')}</thead>}
        <tbody>{(head ? others : rows).map((row, i) => <Fragment key={i}>{cells(row, 'td')}</Fragment>)}</tbody>
      </table>
    </div>
  );
};
Table.propTypes = { rows: PropTypes.array.isRequired, head: PropTypes.bool.isRequired };

const CALLOUTS = { note: 'Note', tip: 'Tip', warning: 'Watch out' };

const BLOCKS = {
  pre: ({ text, language, file, marks }) => <Code text={text} language={language} file={file} marks={marks} />,
  figure: ({ picture, wide }, onOpen) => <Figure picture={picture} wide={wide} onOpen={onOpen} />,
  pictures: ({ pictures }, onOpen) => <Pictures pictures={pictures} onOpen={onOpen} />,
  // A video leads to my channel, and from there to me.
  video: ({ id, caption }) => !isUpwork && <Video id={id} caption={caption} />,
  table: ({ rows, head }) => <Table rows={rows} head={head} />,
  hr: () => <hr />,
  button: ({ children: [{ href, children }] }) => (
    <p className='post-button'><Anchor href={href} className='story-button'>{children.map(drawn)}</Anchor></p>
  ),
  aside: ({ kind, blocks }, onOpen) => (
    <aside className='post-callout' data-kind={kind}>
      <p>{CALLOUTS[kind] || CALLOUTS.note}</p>
      {all(blocks, onOpen)}
    </aside>
  ),
  details: ({ title, blocks }, onOpen) => (
    <details className='post-fold'>
      <summary>{title}</summary>
      <div>{all(blocks, onOpen)}</div>
    </details>
  ),
};

const all = (blocks, onOpen) =>
  blocks.map((block, i) => (BLOCKS[block.tag] ? <Fragment key={i}>{BLOCKS[block.tag](block, onOpen)}</Fragment> : drawn(block, i)));

/** The body of a post, from the blocks of `articleOf`. */
const Article = ({ blocks, onOpen }) => <div className='post-body'>{all(blocks, onOpen)}</div>;

Article.propTypes = { blocks: PropTypes.array.isRequired, onOpen: PropTypes.func.isRequired };

export default Article;
