import { useCallback, useRef } from 'react';
import PropTypes from 'prop-types';
import { Link } from 'react-router-dom';
import { FaGooglePlay } from 'react-icons/fa6';
import { KIND } from './engine/shaders';
import Forming from '../components/Squares/Forming';
import { useCame } from '../hooks/useCame';
import { useNear, useScene, useStage } from './stageContext';
import { PRODUCTS } from './facts';
import More from './More';
import Title from './Title';
import useProjectLink from './useProjectLink';

const fit = (rect, view) => [
  rect.left + rect.width / 2,
  rect.top - view.top + rect.height / 2,
  rect.width,
  1,
];

const Product = ({ product, layer }) => {
  const stage = useStage();
  const link = useProjectLink();
  const section = useRef(null);
  const anchor = useRef(null);
  const image = useRef(null);
  const came = useCame(image);

  // The squares build the picture, then the sharp one takes over. It leaves a
  // little later than it comes, so a stop right there doesn't make it blink.
  const onThere = useCallback((there) => {
    if (!image.current) return;
    if (there > 0.995) image.current.style.opacity = 1;
    else if (there < 0.98) image.current.style.opacity = 0;
  }, []);
  useScene(section, anchor, { order: 4 + layer, kind: KIND.picture, fit, layer, onThere });
  useNear(section, () => {
    const small = new Image();
    small.src = `/work/${product.file}-720.webp`;
    stage?.picture(small, layer).catch((error) => console.error(error));
  });

  return (
    <article ref={section} className='relative w-full md:min-h-[135svh] side:min-h-0'>
      <div className='grid items-center gap-x-[clamp(1rem,2.2vw,2rem)] gap-y-8 story-frame min-h-svh content-center py-16 md:sticky md:top-0 *:min-w-0 across:content-normal across:grid-cols-12 side:static side:grid-cols-12 side:py-8'>
        <div ref={anchor} data-still className='relative aspect-[4/3] w-full across:col-span-7 side:col-span-6'>
          {/* The same way as the button beside it, so the keyboard stops there only once. */}
          <Forming on={!came} />
          <Link to={link(product.id)} tabIndex={-1} className='work-picture relative block h-full w-full pointer-all'>
            <img
              ref={image}
              src={`/work/${product.file}.webp`}
              srcSet={`/work/${product.file}-720.webp 720w, /work/${product.file}.webp 1440w`}
              sizes='(min-width: 1024px) and (min-aspect-ratio: 1/1) 55vw, 96vw'
              width={1440}
              height={1080}
              loading='lazy'
              decoding='async'
              alt={product.alt}
              className='h-full w-full transition-opacity duration-300'
            />
          </Link>
        </div>
        <div className='story-calm pointer-all across:col-span-5 across:pl-6 side:col-span-6'>
          <h3 className='text-rox-italic text-[min(17.2vw,clamp(3.4rem,2.4rem+3.4vw,6rem))] leading-[0.9] tracking-[-0.03em] across:text-[min(40px+3.6vw,clamp(3.4rem,2.4rem+3.4vw,6rem))] side:text-[2.75rem]'>{product.name}</h3>
          <p className='type-item mt-5'>{product.line}</p>
          <p className='type-lead mt-4 text-onPrimary-main'>{product.detail}</p>
          <p className='type-note mt-4 text-secondary-light side:hidden'>{product.tools}</p>
          <div className='mt-8 story-pair'>
            {product.href && (
              <a href={product.href} target='_blank' rel='noopener noreferrer' className='story-button'>
                {product.href.includes('play.google.com') && <FaGooglePlay aria-hidden='true' className='size-[1.1em]' />}
                {product.brief ? (
                  <>
                    <span className='sm:along:hidden xl:hidden'>{product.brief}</span>
                    <span className='max-sm:hidden across:max-xl:hidden'>{product.open}</span>
                  </>
                ) : (
                  product.open
                )}
              </a>
            )}
            <Link to={link(product.id)} aria-label={`${product.how} it, ${product.name}`} className='story-button' data-line>
              {product.how} it
            </Link>
          </div>
        </div>
      </div>
    </article>
  );
};
Product.propTypes = { product: PropTypes.object.isRequired, layer: PropTypes.number.isRequired };

const Products = () => (
  <section id='work' tabIndex={-1} className='outline-none'>
    <div className='story-frame pt-28 pb-8 pointer-all md:pt-40'>
      <Title loud='you can use'>Three products</Title>
    </div>
    {PRODUCTS.map((product, layer) => (
      <Product key={product.id} product={product} layer={layer} />
    ))}
    <div className='relative story-frame py-24 pointer-all'>
      <h3 className='type-part mb-8'>More I&rsquo;ve built</h3>
      <More />
      <Link
        to='/projects'
        className='type-lead mt-8 inline-block story-link'
      >
        See all projects
      </Link>
    </div>
  </section>
);

export default Products;
