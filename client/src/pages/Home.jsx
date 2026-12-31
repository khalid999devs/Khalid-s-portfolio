import Story from '../immersive/Story';
import MetaCard from '../components/utils/MetaCard';
import { usePageScroll } from '../hooks/usePageScroll';

const Home = () => {
  usePageScroll();
  return (
    <main className='w-full pb-16'>
      {/* Every route owns its metadata -- see the note in App.jsx. */}
      <MetaCard />
      <Story />
    </main>
  );
};

export default Home;
